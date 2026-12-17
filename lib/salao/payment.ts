/**
 * Fechamento de conta da mesa: formas de pagamento, divisão e troco. Puro, em centavos
 * (testado em tests/unit/salao-payment.test.ts). O banco confere tudo de novo ao fechar.
 */
import { centsToDecimal, type Cents } from '@/lib/money';

export const TAB_PAYMENT_METHODS = ['pix', 'cash', 'credit_card', 'debit_card'] as const;
export type TabPaymentMethod = (typeof TAB_PAYMENT_METHODS)[number];

export const TAB_PAYMENT_LABEL: Record<TabPaymentMethod, string> = {
  pix: 'Pix',
  cash: 'Dinheiro',
  credit_card: 'Crédito',
  debit_card: 'Débito',
};

export interface PaymentLine {
  method: TabPaymentMethod;
  amount: Cents;
  /** Só dinheiro: quanto o cliente entregou (para calcular o troco). */
  received: Cents | null;
}

/** Divide o total em partes iguais; os centavos que sobram vão nas primeiras partes. */
export function splitEvenly(total: Cents, people: number): Cents[] {
  const n = Math.max(1, Math.min(20, Math.floor(people)));
  const base = Math.floor(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

export interface PaymentSummary {
  paid: Cents;
  /** Quanto ainda falta (negativo = pagamentos passaram do total). */
  remaining: Cents;
  change: Cents;
}

export function summarizePayments(total: Cents, lines: PaymentLine[]): PaymentSummary {
  const paid = lines.reduce((sum, l) => sum + Math.max(0, l.amount), 0);
  const change = lines.reduce((sum, l) => sum + (l.method === 'cash' && l.received !== null && l.received > l.amount ? l.received - l.amount : 0), 0);
  return { paid, remaining: total - paid, change };
}

/** Motivo de não poder fechar ainda (ou null quando está tudo certo). */
export function paymentProblem(total: Cents, lines: PaymentLine[]): string | null {
  if (total <= 0) return 'A mesa não tem consumo para cobrar.';
  if (lines.length === 0) return 'Informe como o cliente vai pagar.';
  if (lines.length > 20) return 'Use no máximo 20 pagamentos.';
  for (const line of lines) {
    if (!TAB_PAYMENT_METHODS.includes(line.method)) return 'Escolha a forma de pagamento.';
    if (!Number.isInteger(line.amount) || line.amount <= 0) return 'Cada pagamento precisa de um valor maior que zero.';
    if (line.received !== null && (line.method !== 'cash' || line.received < line.amount)) {
      return 'O valor recebido em dinheiro não pode ser menor que o valor pago.';
    }
  }
  const { remaining } = summarizePayments(total, lines);
  if (remaining > 0) return 'Ainda falta receber parte da conta.';
  if (remaining < 0) return 'Os pagamentos passaram do total da conta.';
  return null;
}

/** Formato que a função do banco (salao_close_tab) recebe. */
export function paymentsPayload(lines: PaymentLine[]) {
  return lines.map((l) => ({
    method: l.method,
    amount: centsToDecimal(l.amount),
    ...(l.method === 'cash' && l.received !== null ? { received: centsToDecimal(l.received) } : {}),
  }));
}
