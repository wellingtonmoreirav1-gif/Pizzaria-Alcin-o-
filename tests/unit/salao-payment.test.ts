import { describe, expect, it } from 'vitest';
import { paymentProblem, paymentsPayload, splitEvenly, summarizePayments, type PaymentLine } from '@/lib/salao/payment';

describe('fechamento de conta: divisão, troco e conferência', () => {
  it('divide em partes iguais sem perder centavo', () => {
    expect(splitEvenly(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(splitEvenly(10000, 3).reduce((a, b) => a + b, 0)).toBe(10000);
    expect(splitEvenly(5000, 1)).toEqual([5000]);
    expect(splitEvenly(5000, 0)).toEqual([5000]);
    expect(splitEvenly(1, 2)).toEqual([1, 0]);
  });

  it('soma o que foi pago, o que falta e o troco do dinheiro', () => {
    const lines: PaymentLine[] = [
      { method: 'pix', amount: 2000, received: null },
      { method: 'cash', amount: 1600, received: 2000 },
    ];
    expect(summarizePayments(3600, lines)).toEqual({ paid: 3600, remaining: 0, change: 400 });
    expect(summarizePayments(5000, lines).remaining).toBe(1400);
  });

  it('só deixa fechar quando os pagamentos fecham o total exato', () => {
    const pix = (amount: number): PaymentLine => ({ method: 'pix', amount, received: null });
    expect(paymentProblem(3600, [pix(3600)])).toBeNull();
    expect(paymentProblem(3600, [pix(3500)])).toMatch(/falta/);
    expect(paymentProblem(3600, [pix(3700)])).toMatch(/passaram/);
    expect(paymentProblem(3600, [])).toMatch(/Informe/);
    expect(paymentProblem(0, [pix(0)])).toMatch(/consumo/);
    expect(paymentProblem(3600, [pix(0), pix(3600)])).toMatch(/maior que zero/);
    expect(paymentProblem(3600, [{ method: 'cash', amount: 3600, received: 3000 }])).toMatch(/recebido/);
    expect(paymentProblem(3600, [{ method: 'pix', amount: 3600, received: 5000 }])).toMatch(/recebido/);
  });

  it('manda ao banco em reais com duas casas; recebido só no dinheiro', () => {
    expect(
      paymentsPayload([
        { method: 'cash', amount: 1600, received: 2000 },
        { method: 'debit_card', amount: 2005, received: null },
      ]),
    ).toEqual([
      { method: 'cash', amount: '16.00', received: '20.00' },
      { method: 'debit_card', amount: '20.05' },
    ]);
  });
});
