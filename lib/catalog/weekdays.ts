import type { SupabaseClient } from '@supabase/supabase-js';
import type { CatalogOptionGroup, CatalogProduct } from '@/types/catalog';

/**
 * Dias da semana de cada opção (tabela option_value_weekdays), ex.: acompanhamentos do
 * marmitex de cada dia. Fica numa consulta à parte e tolerante a erro: se a tabela ainda não
 * existir no banco (migration não aplicada), as opções valem todos os dias e o site segue
 * funcionando.
 */
export async function loadOptionWeekdays(client: SupabaseClient): Promise<Map<string, number[]>> {
  const { data, error } = await client.from('option_value_weekdays').select('option_value_id, weekday');
  const map = new Map<string, number[]>();
  if (error || !data) return map;
  for (const row of data as { option_value_id: string; weekday: number }[]) {
    const list = map.get(row.option_value_id) ?? [];
    list.push(row.weekday);
    map.set(row.option_value_id, list);
  }
  return map;
}

function groupWithWeekdays(group: CatalogOptionGroup, weekdays: Map<string, number[]>): CatalogOptionGroup {
  return { ...group, values: group.values.map((v) => ({ ...v, weekdays: weekdays.get(v.id)?.sort((a, b) => a - b) ?? null })) };
}

export function withWeekdays(product: CatalogProduct, weekdays: Map<string, number[]>): CatalogProduct {
  if (weekdays.size === 0) return product;
  return { ...product, groups: product.groups.map((g) => groupWithWeekdays(g, weekdays)) };
}
