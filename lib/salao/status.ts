/**
 * Estado das mesas e das rodadas do salão. Puro (testado em tests/unit/salao-status.test.ts).
 */
import { computeStoreStatus, type HoursConfig } from '@/lib/business-hours';
import type { OrderStatus } from '@/lib/orders/labels';

export type TabStatus = 'open' | 'closing' | 'closed' | 'cancelled';

/**
 * Cor da mesa no salão:
 * free = livre (verde) · occupied = ocupada (vermelho) · preparing = pedido em preparo (amarelo)
 * ready = pedido pronto para levar (azul) · closing = conta pedida (cinza).
 */
export type TableState = 'free' | 'occupied' | 'preparing' | 'ready' | 'closing';

export const TABLE_STATE_LABEL: Record<TableState, string> = {
  free: 'Livre',
  occupied: 'Ocupada',
  preparing: 'Em preparo',
  ready: 'Pronto',
  closing: 'Conta pedida',
};

/** Plural para o resumo ("4 livres", "2 contas pedidas"). */
export const TABLE_STATE_PLURAL: Record<TableState, string> = {
  free: 'livres',
  occupied: 'ocupadas',
  preparing: 'em preparo',
  ready: 'prontas',
  closing: 'contas pedidas',
};

/** Rodada (pedido do garçom) na cozinha: recebido → em preparo → pronto → entregue. */
export const ROUND_STATUS_LABEL: Partial<Record<OrderStatus, string>> = {
  accepted: 'Recebido',
  preparing: 'Em preparo',
  ready: 'Pronto',
  completed: 'Entregue',
  cancelled: 'Cancelado',
};

/**
 * Prioridade do que a equipe precisa ver primeiro: algo pronto (levar à mesa) > conta pedida >
 * algo na cozinha > só ocupada. Sem comanda aberta, a mesa está livre.
 */
export function tableState(tab: { status: TabStatus } | null, roundStatuses: OrderStatus[]): TableState {
  if (!tab || (tab.status !== 'open' && tab.status !== 'closing')) return 'free';
  if (roundStatuses.includes('ready')) return 'ready';
  if (tab.status === 'closing') return 'closing';
  if (roundStatuses.some((s) => s === 'accepted' || s === 'preparing')) return 'preparing';
  return 'occupied';
}

/**
 * Turnos valendo para o salão: os do horário de hoje, mesmo com os pedidos do SITE pausados ou
 * suspensos (a pausa vale para o site, não para quem já está sentado). Fora do horário, sem
 * restrição de turno (null): a casa decide o que serve.
 */
export function salonShifts(hours: HoursConfig, now: Date): ('lunch' | 'dinner')[] | null {
  const status = computeStoreStatus({ ...hours, settings: { ...hours.settings, acceptingOrders: true, pausedUntil: null } }, now);
  return status.openShifts.length > 0 ? status.openShifts : null;
}

/** De onde veio o pedido, como a cozinha lê: "Mesa 3", "Entrega", "Retirada" ou "No local". */
export function kitchenOrigin(order: { isRound: boolean; tableLabel: string | null; fulfillment: 'delivery' | 'pickup' | 'dine_in' }): string {
  if (order.isRound) return order.tableLabel ?? 'Mesa';
  if (order.fulfillment === 'delivery') return 'Entrega';
  if (order.fulfillment === 'pickup') return 'Retirada';
  return order.tableLabel ? `${order.tableLabel} (site)` : 'No local (site)';
}

/** Minutos esperando desde que entrou na cozinha (nunca negativo). */
export function waitingMinutes(sentAt: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(sentAt).getTime()) / 60_000));
}

/** Passou do tempo combinado: o cartão fica em destaque na cozinha. */
export const KITCHEN_LATE_MINUTES = 25;

/**
 * Próximo passo na cozinha. Pedido do site pronto fica com o atendente (entrega/retirada);
 * rodada do salão pronta a cozinha (ou o garçom) marca como entregue.
 */
export function kitchenNextStep(order: {
  status: 'accepted' | 'preparing' | 'ready';
  isRound: boolean;
}): { to: 'preparing' | 'ready' | 'completed'; label: string } | null {
  if (order.status === 'accepted') return { to: 'preparing', label: 'Começar preparo' };
  if (order.status === 'preparing') return { to: 'ready', label: 'Pronto' };
  return order.isRound ? { to: 'completed', label: 'Entregue' } : null;
}

/**
 * Dia do histórico de contas (fuso de Fortaleza, UTC−3 o ano todo): intervalo UTC [from, to),
 * dia anterior e seguinte (sem passar de hoje). Data inválida ou futura vira hoje.
 */
export function historyDay(input: string | undefined, now: Date) {
  const shift = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const today = new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
  const valid = typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input) && !Number.isNaN(Date.parse(`${input}T12:00:00Z`));
  const day = valid && input <= today ? input : today;
  const from = new Date(`${day}T00:00:00-03:00`).toISOString();
  return {
    day,
    from,
    to: new Date(Date.parse(from) + 86_400_000).toISOString(),
    prev: shift(day, -1),
    next: day < today ? shift(day, 1) : null,
    isToday: day === today,
  };
}
