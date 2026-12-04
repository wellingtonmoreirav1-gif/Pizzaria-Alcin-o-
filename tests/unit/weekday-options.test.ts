import { describe, expect, it } from 'vitest';
import { isOptionServedOn, isProductOrderable, priceLine, storeWeekday, unavailableReason } from '@/lib/pricing';
import { IDS, lunchProduct } from '../fixtures/catalog';
import type { CatalogProduct } from '@/types/catalog';

// 04/12/2026 é sexta-feira (5); 06/12/2026, domingo (0). Meio-dia em São Bento = 15h UTC.
const sexta = new Date('2026-12-04T15:00:00Z');
const domingo = new Date('2026-12-06T15:00:00Z');

/** Marmitex de teste: Arroz todo dia, Feijão só sexta, Farofa só sábado. */
function marmitex(): CatalogProduct {
  const p = lunchProduct();
  const [group] = p.groups;
  const days: Record<string, number[] | null> = { [IDS.side1]: null, [IDS.side2]: [5], [IDS.side3]: [6] };
  return { ...p, groups: [{ ...group!, values: group!.values.map((v) => ({ ...v, weekdays: days[v.id] ?? null })) }] };
}

describe('opções por dia da semana (marmitex)', () => {
  it('usa o dia da semana no fuso da loja', () => {
    expect(storeWeekday(sexta)).toBe(5);
    expect(storeWeekday(domingo)).toBe(0);
    // 23h30 de sábado em São Bento já é domingo em UTC: continua sábado para a loja.
    expect(storeWeekday(new Date('2026-12-06T02:30:00Z'))).toBe(6);
  });

  it('sem dias cadastrados vale todos os dias', () => {
    expect(isOptionServedOn({ weekdays: null }, domingo)).toBe(true);
    expect(isOptionServedOn({ weekdays: [] }, domingo)).toBe(true);
    expect(isOptionServedOn({ weekdays: [5] }, sexta)).toBe(true);
    expect(isOptionServedOn({ weekdays: [5] }, domingo)).toBe(false);
  });

  it('o servidor recusa acompanhamento que não é do dia', () => {
    const p = marmitex();
    const sel = (ids: string[]) => ({ productId: p.id, variantId: null, options: { [IDS.sidesGroup]: ids }, quantity: 1 });
    expect(priceLine(p, sel([IDS.side1, IDS.side2]), { now: sexta, openShifts: null }).ok).toBe(true);
    const r = priceLine(p, sel([IDS.side3]), { now: sexta, openShifts: null });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('OPTION_NOT_TODAY');
      expect(r.error.message).toContain('não é servido hoje');
    }
  });

  it('dia sem acompanhamento suficiente: "Hoje não tem" e não pode ser pedido', () => {
    const p = marmitex();
    const semArroz: CatalogProduct = {
      ...p,
      groups: [{ ...p.groups[0]!, values: p.groups[0]!.values.filter((v) => v.id !== IDS.side1) }],
    };
    expect(isProductOrderable(semArroz, sexta)).toBe(true);
    expect(isProductOrderable(semArroz, domingo)).toBe(false);
    expect(unavailableReason(semArroz, domingo)).toBe('today');
    expect(unavailableReason(semArroz, sexta)).toBeNull();
  });
});
