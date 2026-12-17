import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { as, connect, createOrder, createUser, orderPayload, resetDatabase } from './helpers';

/** Salão, etapa 1 (Issue #56): mesas, comandas, rodadas, pagamentos e papéis garçom/cozinha. */
let client: pg.Client;
let manager: string;
let attendant: string;
let waiter: string;
let waiter2: string;
let kitchen: string;

beforeAll(async () => {
  resetDatabase();
  client = await connect();
  manager = await createUser(client, 'gerente@teste.local', 'manager');
  attendant = await createUser(client, 'caixa@teste.local', 'attendant');
  waiter = await createUser(client, 'garcom@teste.local', 'waiter');
  waiter2 = await createUser(client, 'garcom2@teste.local', 'waiter');
  kitchen = await createUser(client, 'cozinha@teste.local', 'kitchen');
});
afterAll(async () => {
  await client.end();
});

const service = <T>(fn: (c: pg.Client) => Promise<T>) => as(client, { role: 'service_role' }, fn);
const user = <T>(userId: string, fn: (c: pg.Client) => Promise<T>) => as(client, { role: 'authenticated', userId }, fn);

async function newTable(label: string) {
  const { rows } = await user(manager, (c) => c.query(`insert into public.dining_tables (label, sort_order) values ($1, 1) returning id`, [label]));
  return rows[0].id as string;
}
async function openTab(tableId: string, actor = waiter) {
  const { rows } = await service((c) => c.query('select public.salao_open_tab($1, $2) as id', [tableId, actor]));
  return rows[0].id as string;
}
/** Rodada com os mesmos itens do pedido de exemplo (R$ 18,00), lançada pelo garçom. */
function roundPayload(tabId: string, overrides: Record<string, unknown> = {}) {
  const base = orderPayload();
  return {
    idempotency_key: randomUUID(),
    request_hash: 'rodada',
    tab_id: tabId,
    staff_id: waiter,
    staff_role: 'waiter',
    service_shift: 'dinner',
    notes: null,
    gross_subtotal: base.gross_subtotal,
    discount_total: base.discount_total,
    items_subtotal: base.items_subtotal,
    total: base.total,
    items: base.items,
    ...overrides,
  };
}
async function addRound(tabId: string, overrides: Record<string, unknown> = {}) {
  const payload = roundPayload(tabId, overrides);
  const { rows } = await service((c) => c.query('select * from public.salao_add_round($1)', [JSON.stringify(payload)]));
  return { ...rows[0], payload } as { order_id: string; order_code: string; created: boolean; payload: ReturnType<typeof roundPayload> };
}
const statusOf = async (orderId: string) => (await client.query('select status from public.orders where id = $1', [orderId])).rows[0].status;
const setStatus = (who: string, orderId: string, to: string, reason: string | null = null) =>
  user(who, (c) => c.query('select (public.update_order_status($1, $2::public.order_status, null, $3::public.cancel_reason)).status', [orderId, to, reason]));

describe('papéis garçom e cozinha', () => {
  it('não leem pedidos do site (dados pessoais) nem mudam taxa, operação ou cardápio', async () => {
    const site = await createOrder(client);
    for (const who of [waiter, kitchen]) {
      const orders = await user(who, (c) => c.query('select id, customer_phone from public.orders'));
      expect(orders.rowCount).toBe(0);
      await expect(user(who, (c) => c.query('select public.set_delivery_fee($1, 5, true, null)', [site.order_id]))).rejects.toThrow(/not_authorized/);
      await expect(user(who, (c) => c.query('select public.set_operation_status(false, null, null, false)'))).rejects.toThrow(/not_authorized/);
      const upd = await user(who, (c) => c.query(`update public.product_variants set price = 0.01 returning id`));
      expect(upd.rowCount).toBe(0);
      // Não aceitam nem cancelam pedido do site.
      await expect(setStatus(who, site.order_id, 'accepted')).rejects.toThrow(/not_authorized/);
      await expect(setStatus(who, site.order_id, 'cancelled', 'other')).rejects.toThrow(/not_authorized/);
    }
    // O atendente continua lendo os pedidos do site.
    const staff = await user(attendant, (c) => c.query('select id from public.orders where id = $1', [site.order_id]));
    expect(staff.rowCount).toBe(1);
  });

  it('só o servidor lança rodada, abre ou fecha comanda (nem o garçom direto pelo banco)', async () => {
    const table = await newTable('Mesa direta');
    await expect(user(waiter, (c) => c.query('select public.salao_open_tab($1, $2)', [table, waiter]))).rejects.toThrow(/permission denied/);
    await expect(user(waiter, (c) => c.query(`insert into public.table_tabs (table_id) values ($1)`, [table]))).rejects.toThrow(/permission denied/);
    await expect(user(waiter, (c) => c.query(`insert into public.dining_tables (label) values ('Mesa do garçom')`))).rejects.toThrow(/row-level security/);
  });
});

describe('mesas e comandas', () => {
  it('nome da mesa é único (sem diferenciar maiúsculas) e o garçom e a cozinha leem as mesas', async () => {
    await newTable('Mesa 1');
    await expect(newTable('mesa 1 ')).rejects.toThrow(/dining_tables_label_unique/);
    const seenByWaiter = await user(waiter, (c) => c.query(`select label from public.dining_tables where label = 'Mesa 1'`));
    const seenByKitchen = await user(kitchen, (c) => c.query(`select label from public.dining_tables where label = 'Mesa 1'`));
    expect([seenByWaiter.rowCount, seenByKitchen.rowCount]).toEqual([1, 1]);
    const anon = await as(client, { role: 'anon' }, (c) => c.query('select 1 from public.dining_tables').catch((e: Error) => e));
    expect(anon).toBeInstanceOf(Error);
  });

  it('dois garçons abrindo a mesma mesa caem na mesma comanda; mesa inativa não abre', async () => {
    const table = await newTable('Mesa 2');
    const [a, b] = await Promise.all([openTab(table, waiter), openTab(table, waiter2)]);
    expect(a).toBe(b);
    const open = await client.query(`select count(*)::int as n from public.table_tabs where table_id = $1 and status in ('open', 'closing')`, [table]);
    expect(open.rows[0].n).toBe(1);
    const inactive = await newTable('Mesa inativa');
    await user(manager, (c) => c.query('update public.dining_tables set is_active = false where id = $1', [inactive]));
    await expect(openTab(inactive)).rejects.toThrow(/table_not_found/);
  });
});

describe('rodadas', () => {
  it('rodada entra como "recebido" na cozinha, com o garçom e a mesa; repetir o envio não duplica', async () => {
    const table = await newTable('Mesa 3');
    const tab = await openTab(table);
    const first = await addRound(tab);
    expect(first.created).toBe(true);
    const again = await service((c) => c.query('select * from public.salao_add_round($1)', [JSON.stringify(first.payload)]));
    expect(again.rows[0]).toMatchObject({ order_id: first.order_id, created: false });
    const { rows } = await client.query(
      `select o.status, o.fulfillment, o.table_label, o.staff_id, o.payment_method, o.customer_phone, o.total::text,
              (select count(*)::int from public.order_items i where i.order_id = o.id) as items,
              (select changed_by_role from public.order_status_history h where h.order_id = o.id) as role
       from public.orders o where o.id = $1`,
      [first.order_id],
    );
    expect(rows[0]).toEqual({
      status: 'accepted',
      fulfillment: 'dine_in',
      table_label: 'Mesa 3',
      staff_id: waiter,
      payment_method: null,
      customer_phone: null,
      total: '18.00',
      items: 2,
      role: 'waiter',
    });
    // Mesma chave em outra comanda é recusada.
    const otherTab = await openTab(await newTable('Mesa 3B'));
    await expect(service((c) => c.query('select * from public.salao_add_round($1)', [JSON.stringify({ ...first.payload, tab_id: otherTab })]))).rejects.toThrow(
      /idempotency_conflict/,
    );
  });

  it('recusa rodada cujos itens não somam o subtotal', async () => {
    const tab = await openTab(await newTable('Mesa 4'));
    await expect(addRound(tab, { gross_subtotal: '25.00', discount_total: '2.00', items_subtotal: '23.00', total: '23.00' })).rejects.toThrow(
      /round_total_mismatch/,
    );
  });

  it('cozinha: recebido → em preparo → pronto; garçom marca entregue; garçom não pula a cozinha', async () => {
    const tab = await openTab(await newTable('Mesa 5'));
    const r = await addRound(tab);
    await expect(setStatus(waiter, r.order_id, 'preparing')).rejects.toThrow(/not_authorized/);
    await setStatus(kitchen, r.order_id, 'preparing');
    await setStatus(kitchen, r.order_id, 'ready');
    await setStatus(waiter, r.order_id, 'completed');
    expect(await statusOf(r.order_id)).toBe('completed');
  });

  it('garçom cancela a própria rodada só antes do preparo; a de outro garçom, não', async () => {
    const tab = await openTab(await newTable('Mesa 6'));
    const mine = await addRound(tab);
    const other = await addRound(tab, { staff_id: waiter2 });
    await expect(setStatus(waiter, other.order_id, 'cancelled', 'other')).rejects.toThrow(/not_authorized/);
    await setStatus(waiter, mine.order_id, 'cancelled', 'other');
    expect(await statusOf(mine.order_id)).toBe('cancelled');
    await setStatus(kitchen, other.order_id, 'preparing');
    await expect(setStatus(waiter2, other.order_id, 'cancelled', 'other')).rejects.toThrow(/not_authorized/);
  });
});

describe('fechamento da conta', () => {
  async function readyTabWithTwoRounds(label: string) {
    const tab = await openTab(await newTable(label));
    const r1 = await addRound(tab);
    const r2 = await addRound(tab);
    for (const r of [r1, r2]) {
      await setStatus(kitchen, r.order_id, 'preparing');
      await setStatus(kitchen, r.order_id, 'ready');
    }
    return { tab, r1, r2 };
  }
  const close = (tab: string, payments: unknown[]) =>
    service((c) => c.query('select * from public.salao_close_tab($1, $2, $3, $4)', [tab, JSON.stringify(payments), attendant, 'attendant']));

  it('não fecha com pedido na cozinha nem com pagamentos que não somam o consumo', async () => {
    const tab = await openTab(await newTable('Mesa 7'));
    const r = await addRound(tab);
    await expect(close(tab, [{ method: 'pix', amount: 18 }])).rejects.toThrow(/rounds_in_kitchen/);
    await setStatus(kitchen, r.order_id, 'preparing');
    await setStatus(kitchen, r.order_id, 'ready');
    await expect(close(tab, [{ method: 'pix', amount: 17.99 }])).rejects.toThrow(/payments_mismatch/);
    await expect(close(tab, [{ method: 'on_delivery', amount: 18 }])).rejects.toThrow(/invalid_payment/);
    await expect(close(tab, [{ method: 'pix', amount: 18, received: 20 }])).rejects.toThrow(/invalid_payment/);
    await expect(close(tab, [])).rejects.toThrow(/payments_required/);
    // Nada foi gravado nas tentativas que falharam.
    expect((await client.query('select count(*)::int as n from public.tab_payments where tab_id = $1', [tab])).rows[0].n).toBe(0);
  });

  it('pagamento dividido com troco: fecha, marca o que estava pronto como entregue e libera a mesa', async () => {
    const { tab, r1, r2 } = await readyTabWithTwoRounds('Mesa 8');
    const { rows } = await close(tab, [
      { method: 'pix', amount: 20 },
      { method: 'cash', amount: 16, received: 20 },
    ]);
    expect(rows[0]).toMatchObject({ status: 'closed', total: '36.00', paid_total: '36.00', change_given: '4.00' });
    expect([await statusOf(r1.order_id), await statusOf(r2.order_id)]).toEqual(['completed', 'completed']);
    const pays = await user(attendant, (c) => c.query('select method::text, amount::text from public.tab_payments where tab_id = $1 order by id', [tab]));
    expect(pays.rows).toEqual([
      { method: 'pix', amount: '20.00' },
      { method: 'cash', amount: '16.00' },
    ]);
    // Garçom não vê os pagamentos.
    expect((await user(waiter, (c) => c.query('select 1 from public.tab_payments where tab_id = $1', [tab]))).rowCount).toBe(0);
    // Comanda fechada não recebe rodada, não muda status e a mesa abre uma comanda nova.
    await expect(addRound(tab)).rejects.toThrow(/tab_closed/);
    await expect(close(tab, [{ method: 'pix', amount: 36 }])).rejects.toThrow(/tab_closed/);
    const table = (await client.query('select table_id from public.table_tabs where id = $1', [tab])).rows[0].table_id;
    expect(await openTab(table)).not.toBe(tab);
  });

  it('pedir a conta deixa a mesa "fechando"; nova rodada volta a "aberta"', async () => {
    const tab = await openTab(await newTable('Mesa 9'));
    await addRound(tab);
    await service((c) => c.query('select public.salao_request_bill($1)', [tab]));
    expect((await client.query('select status from public.table_tabs where id = $1', [tab])).rows[0].status).toBe('closing');
    await addRound(tab);
    expect((await client.query('select status, bill_requested_at from public.table_tabs where id = $1', [tab])).rows[0]).toEqual({
      status: 'open',
      bill_requested_at: null,
    });
  });

  it('cancelar comanda: vazia qualquer um; com consumo só gerente, com motivo', async () => {
    const empty = await openTab(await newTable('Mesa 10'));
    const { rows } = await service((c) => c.query('select (public.salao_cancel_tab($1, $2, $3, null)).status', [empty, waiter, 'waiter']));
    expect(rows[0].status).toBe('cancelled');

    const tab = await openTab(await newTable('Mesa 11'));
    const r = await addRound(tab);
    await expect(service((c) => c.query('select public.salao_cancel_tab($1, $2, $3, $4)', [tab, waiter, 'waiter', 'erro']))).rejects.toThrow(/not_authorized/);
    await expect(service((c) => c.query('select public.salao_cancel_tab($1, $2, $3, null)', [tab, manager, 'manager']))).rejects.toThrow(/note_required/);
    await service((c) => c.query('select public.salao_cancel_tab($1, $2, $3, $4)', [tab, manager, 'manager', 'Cliente foi embora']));
    expect(await statusOf(r.order_id)).toBe('cancelled');
  });
});

describe('pedido do site continua igual', () => {
  it('pedido do site ainda exige nome, telefone e forma de pagamento', async () => {
    await expect(createOrder(client, { customer_phone: null })).rejects.toThrow(/orders_customer_or_tab/);
    await expect(createOrder(client, { payment_method: null })).rejects.toThrow(/orders_payment_or_tab/);
    const ok = await createOrder(client);
    expect(ok.created).toBe(true);
  });
});

describe('relatórios contam o salão só com a conta paga (etapa 5)', () => {
  const from = '2000-01-01T00:00:00Z';
  const to = '2100-01-01T00:00:00Z';
  const overview = async () =>
    (await user(manager, (c) => c.query('select public.report_overview($1, $2) as r', [from, to]))).rows[0].r as {
      revenue: number;
      orders_completed: number;
      salon_open: number;
      salon_completed: number;
    };
  const soldQty = async () => {
    const { rows } = await user(manager, (c) =>
      c.query('select coalesce(sum(quantity), 0)::int as n from public.report_top_products($1, $2, 200)', [from, to]),
    );
    return rows[0].n as number;
  };
  const salonPayments = async () =>
    (
      await user(manager, (c) =>
        c.query(`select dimension, revenue::text from public.report_breakdown($1, $2, 'fulfillment') where dimension = 'salon'`, [from, to]),
      )
    ).rows;

  it('pedido entregue na mesa não é venda até fechar a conta; a comanda inteira é uma venda', async () => {
    const before = await overview();
    const qtyBefore = await soldQty();
    const tab = await openTab(await newTable('Mesa 20'));
    const r1 = await addRound(tab);
    const r2 = await addRound(tab);
    for (const r of [r1, r2]) {
      await setStatus(kitchen, r.order_id, 'preparing');
      await setStatus(kitchen, r.order_id, 'ready');
    }
    // Garçom entregou um deles: ainda não é venda.
    await setStatus(waiter, r1.order_id, 'completed');
    const open = await overview();
    expect(open.revenue).toBe(before.revenue);
    expect(open.orders_completed).toBe(before.orders_completed);
    expect(open.salon_open).toBe(before.salon_open + 1);
    expect(await soldQty()).toBe(qtyBefore);
    // Painel do dia: as rodadas não entram nas contagens de pedidos do site.
    const dash = (await user(manager, (c) => c.query('select public.dashboard_today() as d'))).rows[0].d;
    expect(dash.tabs_open).toBeGreaterThanOrEqual(1);

    await service((c) =>
      c.query('select * from public.salao_close_tab($1, $2, $3, $4)', [
        tab,
        JSON.stringify([
          { method: 'pix', amount: 30 },
          { method: 'debit_card', amount: 6 },
        ]),
        attendant,
        'attendant',
      ]),
    );
    const closed = await overview();
    expect(closed.revenue).toBeCloseTo(before.revenue + 36, 2);
    expect(closed.orders_completed).toBe(before.orders_completed + 1);
    expect(closed.salon_completed).toBe(before.salon_completed + 1);
    expect(closed.salon_open).toBe(before.salon_open);
    expect(await soldQty()).toBeGreaterThan(qtyBefore);
    expect((await salonPayments()).length).toBe(1);
    const pay = await user(manager, (c) => c.query(`select dimension, revenue::text from public.report_breakdown($1, $2, 'payment_method')`, [from, to]));
    expect(pay.rows).toContainEqual({ dimension: 'debit_card', revenue: '6.00' });
    const dashAfter = (await user(manager, (c) => c.query('select public.dashboard_today() as d'))).rows[0].d;
    expect(dashAfter.tabs_closed_today).toBeGreaterThanOrEqual(1);
    expect(Number(dashAfter.salon_revenue_today)).toBeGreaterThanOrEqual(36);
  });
});
