/**
 * Regras das mesas do salão (Painel → Mesas e impressão). Puras: sem Next.js, React ou
 * Supabase (testadas em tests/unit/salao-tables.test.ts).
 */

/** Cabe no nome da mesa gravado em cada pedido (orders.table_label). */
export const TABLE_LABEL_MAX = 20;

/** Tira espaços sobrando ("  Mesa   1 " → "Mesa 1"). */
export function normalizeTableLabel(label: string): string {
  return label.replace(/\s+/g, ' ').trim();
}

/**
 * Nomes "Mesa 1" … "Mesa N" para criar várias de uma vez. Devolve null quando o intervalo
 * é inválido (início maior que o fim, números fora de 1–999 ou mais de 100 mesas).
 */
export function numberedTableLabels(from: number, to: number, prefix = 'Mesa'): string[] | null {
  const name = normalizeTableLabel(prefix) || 'Mesa';
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 999 || from > to || to - from >= 100) return null;
  const labels: string[] = [];
  for (let n = from; n <= to; n++) labels.push(`${name} ${n}`);
  return labels.every((l) => l.length <= TABLE_LABEL_MAX) ? labels : null;
}
