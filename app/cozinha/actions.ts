'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { createSessionClient } from '@/lib/supabase/server';
import { friendlyDbError } from '@/lib/orders/labels';

const STEPS = ['preparing', 'ready', 'completed'] as const;

/**
 * Avança o pedido na cozinha com a sessão de quem está logado: o banco confere o papel
 * (cozinha: em preparo e pronto em qualquer pedido; entregue só nas rodadas das mesas).
 */
export async function advanceKitchenOrder(orderId: string, to: string): Promise<{ ok: boolean; message: string }> {
  await requireStaff([...PERMISSIONS.kitchen]);
  if (!z.uuid().safeParse(orderId).success || !(STEPS as readonly string[]).includes(to)) return { ok: false, message: 'Pedido inválido.' };
  const supabase = await createSessionClient();
  const { error } = await supabase.rpc('update_order_status', { p_order_id: orderId, p_to: to, p_note: null, p_cancel_reason: null });
  if (error) return { ok: false, message: friendlyDbError(error) };
  return { ok: true, message: to === 'preparing' ? 'Em preparo.' : to === 'ready' ? 'Pronto! O garçom já foi avisado.' : 'Entregue.' };
}

export async function signOutKitchen(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect('/admin/login?next=/cozinha');
}
