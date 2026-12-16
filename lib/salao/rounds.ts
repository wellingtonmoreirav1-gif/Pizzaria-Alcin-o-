import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOperationFresh } from '@/lib/catalog/queries';
import { cartProductIds, loadProductsForCart, orderItemsPayload, quoteLines } from '@/lib/orders/create';
import { hashPayload } from '@/lib/orders/token';
import { sumLines, type PricedLine } from '@/lib/pricing';
import { centsToDecimal } from '@/lib/money';
import { friendlyDbError } from '@/lib/orders/labels';
import { reportError } from '@/lib/observability/report';
import { roundSchema } from '@/lib/validation/salao';
import type { StaffContext } from '@/lib/auth/session';
import { salonShifts } from './status';

/** Erros que fazem parte do uso normal (mesa fechada no meio do envio etc.): não vão para o monitoramento. */
const EXPECTED_ERRORS = new Set(['tab_closed', 'idempotency_conflict', 'round_total_mismatch', 'tab_not_found', 'table_not_found']);

export type SendRoundResult =
  | { ok: true; code: string; replayed: boolean }
  | { ok: false; message: string; items?: { index: number; message: string }[]; conflict?: boolean };

/**
 * Lança uma rodada na comanda da mesa (abre a comanda se a mesa estiver livre). Os preços são
 * recalculados aqui, com o cardápio atual, como no pedido do site; o navegador só manda as
 * escolhas. A mesma chave (idempotencyKey) nunca cria duas rodadas.
 */
export async function sendRound(ctx: StaffContext, raw: unknown, now = new Date()): Promise<SendRoundResult> {
  const parsed = roundSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Pedido inválido.' };
  const input = parsed.data;

  const operation = await getOperationFresh();
  const shifts = salonShifts(operation.hours, now);
  const products = await loadProductsForCart(cartProductIds(input.items));
  const quoted = quoteLines(input.items, products, { now, openShifts: shifts });
  const failures = quoted.filter((q) => !q.ok);
  if (failures.length > 0) {
    return {
      ok: false,
      message: 'Alguns itens precisam ser revistos.',
      items: failures.map((f) => ({ index: f.index, message: f.error?.message ?? 'Item indisponível.' })),
    };
  }
  const lines = quoted.map((q) => q.line as PricedLine);
  const totals = sumLines(lines);

  const db = createAdminClient();
  const requestHash = hashPayload({ tableId: input.tableId, items: input.items, notes: input.notes });
  // Reenvio (rede caiu depois de gravar): igual → devolve a mesma rodada; diferente → avisa e
  // não grava nada, para o garçom conferir a mesa antes (nunca duplica nem perde itens em silêncio).
  const existing = await db.from('orders').select('code, request_hash').eq('idempotency_key', input.idempotencyKey).maybeSingle();
  if (existing.data) {
    if (existing.data.request_hash === requestHash) return { ok: true, code: existing.data.code, replayed: true };
    return { ok: false, conflict: true, message: 'Este pedido já tinha sido enviado. Confira os pedidos da mesa antes de enviar o que mudou.' };
  }

  const opened = await db.rpc('salao_open_tab', { p_table_id: input.tableId, p_actor: ctx.user.id });
  if (opened.error || !opened.data) return { ok: false, message: friendlyDbError(opened.error) };

  const { data, error } = await db.rpc('salao_add_round', {
    p_round: {
      idempotency_key: input.idempotencyKey,
      request_hash: requestHash,
      tab_id: opened.data,
      staff_id: ctx.user.id,
      staff_role: ctx.role,
      service_shift: shifts?.at(-1) ?? null,
      notes: input.notes,
      gross_subtotal: centsToDecimal(totals.grossSubtotal),
      discount_total: centsToDecimal(totals.discountTotal),
      items_subtotal: centsToDecimal(totals.itemsSubtotal),
      total: centsToDecimal(totals.itemsSubtotal),
      items: orderItemsPayload(lines),
    },
  });
  const row = (data as { order_code: string; created: boolean }[] | null)?.[0];
  if (error || !row) {
    if (error && !EXPECTED_ERRORS.has(error.message)) {
      reportError('salao', new Error(`rodada não gravada: ${error.message.slice(0, 120)}`), { code: error.code });
    }
    return { ok: false, message: friendlyDbError(error) };
  }
  return { ok: true, code: row.order_code, replayed: !row.created };
}
