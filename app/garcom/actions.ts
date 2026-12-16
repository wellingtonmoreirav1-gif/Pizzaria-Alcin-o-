'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { createSessionClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { friendlyDbError } from '@/lib/orders/labels';
import { sendRound, type SendRoundResult } from '@/lib/salao/rounds';

export type SimpleResult = { ok: boolean; message: string };

/** Envia a rodada da mesa para a cozinha (preços recalculados no servidor). */
export async function sendRoundAction(raw: unknown): Promise<SendRoundResult> {
  const ctx = await requireStaff([...PERMISSIONS.floor]);
  return sendRound(ctx, raw);
}

/** Cliente pediu a conta: a mesa fica "conta pedida" (cinza) no salão. */
export async function requestBillAction(tabId: string): Promise<SimpleResult> {
  await requireStaff([...PERMISSIONS.floor]);
  if (!z.uuid().safeParse(tabId).success) return { ok: false, message: 'Comanda inválida.' };
  const { error } = await createAdminClient().rpc('salao_request_bill', { p_tab_id: tabId });
  return error ? { ok: false, message: friendlyDbError(error) } : { ok: true, message: 'Conta pedida. O caixa já vê a mesa em cinza.' };
}

/**
 * Muda o status de uma rodada com a sessão de quem está logado: o banco confere o papel
 * (garçom: entregue e cancelar a própria rodada ainda não iniciada).
 */
async function setRoundStatus(orderId: string, to: 'completed' | 'cancelled', okMessage: string): Promise<SimpleResult> {
  await requireStaff([...PERMISSIONS.floor]);
  if (!z.uuid().safeParse(orderId).success) return { ok: false, message: 'Pedido inválido.' };
  const supabase = await createSessionClient();
  const { error } = await supabase.rpc('update_order_status', {
    p_order_id: orderId,
    p_to: to,
    p_note: to === 'cancelled' ? 'Cancelado pelo garçom' : null,
    p_cancel_reason: to === 'cancelled' ? 'other' : null,
  });
  return error ? { ok: false, message: friendlyDbError(error) } : { ok: true, message: okMessage };
}

export async function markDeliveredAction(orderId: string): Promise<SimpleResult> {
  return setRoundStatus(orderId, 'completed', 'Marcado como entregue.');
}

export async function cancelRoundAction(orderId: string): Promise<SimpleResult> {
  return setRoundStatus(orderId, 'cancelled', 'Pedido cancelado. A cozinha já foi avisada.');
}

/** Sai da conta (celular compartilhado entre garçons). */
export async function signOutAction(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect('/admin/login?next=/garcom');
}
