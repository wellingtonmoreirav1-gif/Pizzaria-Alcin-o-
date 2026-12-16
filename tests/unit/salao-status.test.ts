import { describe, expect, it } from 'vitest';
import type { HoursConfig } from '@/lib/business-hours';
import { salonShifts, tableState } from '@/lib/salao/status';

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
