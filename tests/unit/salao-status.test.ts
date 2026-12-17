import { describe, expect, it } from 'vitest';
import type { HoursConfig } from '@/lib/business-hours';
import { historyDay, salonShifts, tableState } from '@/lib/salao/status';

describe('estado da mesa no salão', () => {
  it('sem comanda aberta a mesa está livre', () => {
    expect(tableState(null, [])).toBe('free');
    expect(tableState({ status: 'closed' }, ['completed'])).toBe('free');
    expect(tableState({ status: 'cancelled' }, [])).toBe('free');
  });

  it('pronto para levar vem antes de tudo; depois conta pedida, cozinha e ocupada', () => {
    expect(tableState({ status: 'open' }, [])).toBe('occupied');
    expect(tableState({ status: 'open' }, ['completed', 'cancelled'])).toBe('occupied');
    expect(tableState({ status: 'open' }, ['accepted'])).toBe('preparing');
    expect(tableState({ status: 'open' }, ['completed', 'preparing'])).toBe('preparing');
    expect(tableState({ status: 'open' }, ['preparing', 'ready'])).toBe('ready');
    expect(tableState({ status: 'closing' }, ['completed'])).toBe('closing');
    expect(tableState({ status: 'closing' }, ['ready'])).toBe('ready');
  });
});

describe('turno do salão', () => {
  // 2026-10-19 é segunda-feira; Fortaleza = UTC-3.
  const at = (local: string) => new Date(`${local}-03:00`);
  const config = (settings: Partial<HoursConfig['settings']> = {}): HoursConfig => ({
    hours: [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) => [
      { weekday, shift: 'lunch' as const, opensAt: '10:30:00', closesAt: null, isActive: true },
      { weekday, shift: 'dinner' as const, opensAt: '18:30:00', closesAt: '23:00:00', isActive: true },
    ]),
    exceptions: [],
    settings: {
      timezone: 'America/Fortaleza',
      acceptingOrders: true,
      pausedUntil: null,
      pauseMessage: null,
      lunchClosedOn: null,
      orderGraceMinutes: 0,
      ...settings,
    },
  });

  it('segue o turno do horário mesmo com os pedidos do site pausados ou suspensos', () => {
    expect(salonShifts(config(), at('2026-10-19T12:00:00'))).toEqual(['lunch']);
    expect(salonShifts(config({ acceptingOrders: false }), at('2026-10-19T20:00:00'))).toEqual(['dinner']);
    expect(salonShifts(config({ pausedUntil: '2026-10-19T23:30:00Z' }), at('2026-10-19T20:00:00'))).toEqual(['dinner']);
  });

  it('fora do horário não restringe turno', () => {
    expect(salonShifts(config(), at('2026-10-19T09:00:00'))).toBeNull();
  });
});

describe('cozinha', () => {
  it('mostra a origem do pedido sem dados do cliente', async () => {
    const { kitchenOrigin } = await import('@/lib/salao/status');
    expect(kitchenOrigin({ isRound: true, tableLabel: 'Mesa 3', fulfillment: 'dine_in' })).toBe('Mesa 3');
    expect(kitchenOrigin({ isRound: false, tableLabel: null, fulfillment: 'delivery' })).toBe('Entrega');
    expect(kitchenOrigin({ isRound: false, tableLabel: null, fulfillment: 'pickup' })).toBe('Retirada');
    expect(kitchenOrigin({ isRound: false, tableLabel: 'Varanda', fulfillment: 'dine_in' })).toBe('Varanda (site)');
  });

  it('conta os minutos de espera', async () => {
    const { waitingMinutes } = await import('@/lib/salao/status');
    const now = new Date('2026-12-16T20:30:00Z');
    expect(waitingMinutes('2026-12-16T20:18:30Z', now)).toBe(11);
    expect(waitingMinutes('2026-12-16T20:31:00Z', now)).toBe(0);
  });

  it('próximo passo: preparo → pronto → entregue (só mesa); site pronto fica com o atendente', async () => {
    const { kitchenNextStep } = await import('@/lib/salao/status');
    expect(kitchenNextStep({ status: 'accepted', isRound: false })?.to).toBe('preparing');
    expect(kitchenNextStep({ status: 'preparing', isRound: true })?.to).toBe('ready');
    expect(kitchenNextStep({ status: 'ready', isRound: true })).toEqual({ to: 'completed', label: 'Entregue' });
    expect(kitchenNextStep({ status: 'ready', isRound: false })).toBeNull();
  });
});

describe('dia do histórico de contas', () => {
  const now = new Date('2026-12-17T02:30:00Z'); // 16/12, 23:30 em Fortaleza
  it('padrão é hoje no fuso da loja, com intervalo de 24 h em UTC', () => {
    expect(historyDay(undefined, now)).toEqual({
      day: '2026-12-16',
      from: '2026-12-16T03:00:00.000Z',
      to: '2026-12-17T03:00:00.000Z',
      prev: '2026-12-15',
      next: null,
      isToday: true,
    });
  });
  it('aceita dia passado e recusa data inválida ou futura', () => {
    expect(historyDay('2026-12-01', now)).toMatchObject({ day: '2026-12-01', next: '2026-12-02', isToday: false });
    expect(historyDay('2026-12-20', now).day).toBe('2026-12-16');
    expect(historyDay('ontem', now).day).toBe('2026-12-16');
  });
});
