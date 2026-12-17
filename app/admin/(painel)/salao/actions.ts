'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { createSessionClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { friendlyDbError } from '@/lib/orders/labels';
import { reportError } from '@/lib/observability/report';
import { paymentsPayload, TAB_PAYMENT_METHODS } from '@/lib/salao/payment';

export type CloseResult = { ok: boolean; message: string; tabId?: string };

const closeSchema = z.object({
  tabId: z.uuid(),
  payments: z
    .array(
      z.object({
        method: z.enum(TAB_PAYMENT_METHODS),
        amount: z.number().int().positive().max(10_000_000),
        received: z.number().int().positive().max(10_000_000).nullable(),
      }),
    )
    .min(1, 'Informe como a conta foi paga.')
    .max(20, 'Use no máximo 20 pagamentos.'),
});

/**
 * Fecha a conta da mesa. O banco confere que os pagamentos somam exatamente o consumo, que
 * nada está na cozinha e registra quem fechou. A mesa fica livre na hora.
 */
export async function closeTabAction(raw: unknown): Promise<CloseResult> {
  const ctx = await requireStaff([...PERMISSIONS.salon]);
  const parsed = closeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Pagamento inválido.' };
  const { tabId, payments } = parsed.data;
  const { error } = await createAdminClient().rpc('salao_close_tab', {
    p_tab_id: tabId,
    p_payments: paymentsPayload(payments),
    p_actor: ctx.user.id,
    p_actor_role: ctx.role,
  });
  if (error) {
    const known = friendlyDbError(error);
    if (known.startsWith('Não foi possível')) reportError('salao.fechar-conta', error);
    return { ok: false, message: known };
  }
  revalidatePath('/admin/salao');
  return { ok: true, message: 'Conta fechada. A mesa está livre.', tabId };
}

/**
 * Cancela a comanda (mesa aberta por engano ou cliente foi embora). Com consumo, o banco só
 * aceita gerente ou administrador, e com motivo.
 */
export async function cancelTabAction(tabId: string, note: string | null): Promise<CloseResult> {
  const ctx = await requireStaff([...PERMISSIONS.salon]);
  if (!z.uuid().safeParse(tabId).success) return { ok: false, message: 'Comanda inválida.' };
  const text = note?.trim().slice(0, 300) || null;
  const { error } = await createAdminClient().rpc('salao_cancel_tab', {
    p_tab_id: tabId,
    p_actor: ctx.user.id,
    p_actor_role: ctx.role,
    p_note: text,
  });
  if (error) {
    const key = error.message?.split(':')[0]?.trim();
    if (key === 'not_authorized') return { ok: false, message: 'Mesa com consumo: só gerente ou administrador pode cancelar.' };
    if (key === 'note_required') return { ok: false, message: 'Escreva o motivo do cancelamento.' };
    return { ok: false, message: friendlyDbError(error) };
  }
  revalidatePath('/admin/salao');
  return { ok: true, message: 'Comanda cancelada. A mesa está livre.', tabId };
}

/**
 * O cliente vai pagar e o pedido já foi servido, mas a cozinha não marcou "pronto": marca os
 * pedidos ainda na cozinha como prontos (com a sessão de quem está no caixa; o banco confere).
 */
export async function serveRoundsAction(tabId: string): Promise<CloseResult> {
  await requireStaff([...PERMISSIONS.salon]);
  if (!z.uuid().safeParse(tabId).success) return { ok: false, message: 'Comanda inválida.' };
  const supabase = await createSessionClient();
  const { data, error } = await supabase.from('orders').select('id, status').eq('tab_id', tabId).in('status', ['accepted', 'preparing']);
  if (error) return { ok: false, message: friendlyDbError(error) };
  for (const round of (data ?? []) as { id: string; status: 'accepted' | 'preparing' }[]) {
    const steps = round.status === 'accepted' ? (['preparing', 'ready'] as const) : (['ready'] as const);
    for (const to of steps) {
      const { error: stepError } = await supabase.rpc('update_order_status', {
        p_order_id: round.id,
        p_to: to,
        p_note: 'Servido (marcado no caixa)',
        p_cancel_reason: null,
      });
      if (stepError) return { ok: false, message: friendlyDbError(stepError) };
    }
  }
  revalidatePath('/admin/salao');
  return { ok: true, message: 'Pedidos marcados como servidos.' };
}

/** Cancela um pedido da mesa lançado por engano (a cozinha é avisada pela tela e pelo tempo real). */
export async function cancelRoundFromSalonAction(orderId: string): Promise<CloseResult> {
  await requireStaff([...PERMISSIONS.salon]);
  if (!z.uuid().safeParse(orderId).success) return { ok: false, message: 'Pedido inválido.' };
  const supabase = await createSessionClient();
  const { error } = await supabase.rpc('update_order_status', {
    p_order_id: orderId,
    p_to: 'cancelled',
    p_note: 'Cancelado no caixa',
    p_cancel_reason: 'other',
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath('/admin/salao');
  return { ok: true, message: 'Pedido cancelado e retirado da conta.' };
}
