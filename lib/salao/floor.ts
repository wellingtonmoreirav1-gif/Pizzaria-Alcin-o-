import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { toCents, type Cents } from '@/lib/money';
import type { OrderStatus } from '@/lib/orders/labels';
import { tableState, type TableState, type TabStatus } from './status';
import type { TabPaymentMethod } from './payment';

/*
 * Leituras do salão (mesas, comandas e rodadas). Rodam só no servidor, com a chave secreta,
 * DEPOIS de a página conferir o papel (requireStaff). Trazem apenas o que o salão e a
 * cozinha precisam: nada de nome, telefone ou endereço de clientes do site.
 */

export interface FloorTable {
  id: string;
  label: string;
  state: TableState;
  tabId: string | null;
  openedAt: string | null;
  /** Quem abriu a mesa (garçom responsável). */
  waiterName: string | null;
  total: Cents;
  rounds: number;
}

export interface RoundItem {
  name: string;
  variantName: string | null;
  quantity: number;
  lineTotal: Cents;
  notes: string | null;
  /** Escolhas e adicionais (ex.: "Borda: Catupiry", "½ Calabresa + ½ Frango"). */
  details: string[];
}

export interface Round {
  id: string;
  code: string;
  status: OrderStatus;
  createdAt: string;
  total: Cents;
  staffId: string | null;
  staffName: string | null;
  notes: string | null;
  items: RoundItem[];
}

export interface TableTab {
  table: { id: string; label: string; isActive: boolean };
  tab: { id: string; status: TabStatus; openedAt: string; billRequestedAt: string | null; waiterName: string | null } | null;
  state: TableState;
  rounds: Round[];
  /** Soma das rodadas não canceladas (o que a mesa consumiu até agora). */
  total: Cents;
}

type TabRow = { id: string; table_id: string; status: TabStatus; opened_at: string; bill_requested_at: string | null; opened_by: string | null };
type RoundRow = {
  id: string;
  code: string;
  tab_id: string;
  status: OrderStatus;
  created_at: string;
  total: string | number;
  staff_id: string | null;
  notes: string | null;
};

const money = (value: string | number | null | undefined): Cents => toCents(value ?? 0);

/** Itens com escolhas e observações (o que a cozinha precisa ler). */
const ITEMS_SELECT =
  'order_items(product_name, variant_name, quantity, line_total, notes, sort_order, pricing_detail, order_item_options(group_name, value_name, sort_order))';
type ItemRow = {
  product_name: string;
  variant_name: string | null;
  quantity: number;
  line_total: string | number;
  notes: string | null;
  sort_order: number;
  pricing_detail: { summary?: string[] } | null;
  order_item_options: { group_name: string; value_name: string; sort_order: number }[];
};

function mapItems(items: ItemRow[]): RoundItem[] {
  return [...items]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((i) => ({
      name: i.product_name,
      variantName: i.variant_name,
      quantity: i.quantity,
      lineTotal: money(i.line_total),
      notes: i.notes,
      details: i.pricing_detail?.summary?.length
        ? i.pricing_detail.summary
        : [...i.order_item_options].sort((a, b) => a.sort_order - b.sort_order).map((o) => `${o.group_name}: ${o.value_name}`),
    }));
}

/** Rodadas de uma comanda com itens e nomes da equipe (garçons e quem mais for pedido em `extraIds`). */
async function loadRounds(tabId: string, extraIds: (string | null)[] = []): Promise<{ rounds: Round[]; names: Map<string, string> }> {
  const { data, error } = await createAdminClient()
    .from('orders')
    .select(`id, code, tab_id, status, created_at, total, staff_id, notes, ${ITEMS_SELECT}`)
    .eq('tab_id', tabId)
    .order('created_at');
  if (error) throw error;
  const rows = (data ?? []) as unknown as (RoundRow & { order_items: ItemRow[] })[];
  const names = await staffNames([...rows.map((r) => r.staff_id), ...extraIds]);
  return {
    names,
    rounds: rows.map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      createdAt: r.created_at,
      total: money(r.total),
      staffId: r.staff_id,
      staffName: r.staff_id ? (names.get(r.staff_id) ?? null) : null,
      notes: r.notes,
      items: mapItems(r.order_items),
    })),
  };
}

async function staffNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map();
  const { data } = await createAdminClient().from('profiles').select('id, full_name').in('id', unique);
  // Só o primeiro nome: é o que a equipe usa no salão.
  return new Map((data ?? []).map((p: { id: string; full_name: string | null }) => [p.id, (p.full_name ?? '').trim().split(/\s+/)[0] || 'Equipe']));
}

/** Todas as mesas ativas com a comanda aberta (se houver) e o resumo para a grade do salão. */
export async function getFloorTables(): Promise<FloorTable[]> {
  const db = createAdminClient();
  const [tables, tabs] = await Promise.all([
    db.from('dining_tables').select('id, label').eq('is_active', true).is('deleted_at', null).order('sort_order').order('label'),
    db.from('table_tabs').select('id, table_id, status, opened_at, bill_requested_at, opened_by').in('status', ['open', 'closing']),
  ]);
  if (tables.error) throw tables.error;
  if (tabs.error) throw tabs.error;
  const openTabs = (tabs.data ?? []) as TabRow[];
  const rounds = openTabs.length
    ? ((
        await db
          .from('orders')
          .select('id, code, tab_id, status, created_at, total, staff_id, notes')
          .in(
            'tab_id',
            openTabs.map((t) => t.id),
          )
      ).data ?? [])
    : [];
  const byTab = new Map<string, RoundRow[]>();
  for (const r of rounds as RoundRow[]) byTab.set(r.tab_id, [...(byTab.get(r.tab_id) ?? []), r]);
  const names = await staffNames(openTabs.map((t) => t.opened_by));
  const tabByTable = new Map(openTabs.map((t) => [t.table_id, t]));

  return ((tables.data ?? []) as { id: string; label: string }[]).map((t) => {
    const tab = tabByTable.get(t.id) ?? null;
    const list = tab ? (byTab.get(tab.id) ?? []) : [];
    const live = list.filter((r) => r.status !== 'cancelled');
    return {
      id: t.id,
      label: t.label,
      state: tableState(
        tab,
        list.map((r) => r.status),
      ),
      tabId: tab?.id ?? null,
      openedAt: tab?.opened_at ?? null,
      waiterName: tab?.opened_by ? (names.get(tab.opened_by) ?? null) : null,
      total: live.reduce((sum, r) => sum + money(r.total), 0) as Cents,
      rounds: live.length,
    };
  });
}

/** Uma mesa com a comanda aberta e todas as rodadas (itens agrupados por horário de envio). */
export async function getTableTab(tableId: string): Promise<TableTab | null> {
  const db = createAdminClient();
  const { data: table } = await db.from('dining_tables').select('id, label, is_active').eq('id', tableId).is('deleted_at', null).maybeSingle();
  if (!table) return null;
  const { data: tab } = await db
    .from('table_tabs')
    .select('id, table_id, status, opened_at, bill_requested_at, opened_by')
    .eq('table_id', tableId)
    .in('status', ['open', 'closing'])
    .maybeSingle();
  const tabRow = tab as TabRow | null;
  let rounds: Round[] = [];
  if (tabRow) {
    const loaded = await loadRounds(tabRow.id, [tabRow.opened_by]);
    rounds = loaded.rounds;
    const names = loaded.names;
    const waiter = tabRow.opened_by ? (names.get(tabRow.opened_by) ?? null) : null;
    return {
      table: { id: table.id, label: table.label, isActive: table.is_active },
      tab: { id: tabRow.id, status: tabRow.status, openedAt: tabRow.opened_at, billRequestedAt: tabRow.bill_requested_at, waiterName: waiter },
      state: tableState(
        tabRow,
        rounds.map((r) => r.status),
      ),
      rounds,
      total: rounds.filter((r) => r.status !== 'cancelled').reduce((sum, r) => sum + r.total, 0) as Cents,
    };
  }
  return {
    table: { id: table.id, label: table.label, isActive: table.is_active },
    tab: null,
    state: 'free',
    rounds,
    total: 0 as Cents,
  };
}

export interface KitchenOrder {
  id: string;
  code: string;
  status: Extract<OrderStatus, 'accepted' | 'preparing' | 'ready'>;
  fulfillment: 'delivery' | 'pickup' | 'dine_in';
  /** Mesa da rodada do garçom (ou a mesa informada pelo cliente no site). */
  tableLabel: string | null;
  /** Rodada do salão (garçom) — só elas são "entregues" pela cozinha. */
  isRound: boolean;
  /** Quando entrou na cozinha: envio do garçom ou aceite do atendente. */
  sentAt: string;
  staffName: string | null;
  notes: string | null;
  items: RoundItem[];
}

/**
 * Fila da cozinha: rodadas dos garçons e pedidos do site já aceitos, do mais antigo para o
 * mais novo. Sem nome, telefone ou endereço de clientes.
 */
export async function getKitchenQueue(): Promise<KitchenOrder[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from('orders')
    .select(`id, code, status, fulfillment, table_label, tab_id, staff_id, notes, created_at, accepted_at, ${ITEMS_SELECT}`)
    .in('status', ['accepted', 'preparing', 'ready'])
    .order('accepted_at', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .limit(150);
  if (error) throw error;
  const rows = (data ?? []) as unknown as {
    id: string;
    code: string;
    status: KitchenOrder['status'];
    fulfillment: KitchenOrder['fulfillment'];
    table_label: string | null;
    tab_id: string | null;
    staff_id: string | null;
    notes: string | null;
    created_at: string;
    accepted_at: string | null;
    order_items: ItemRow[];
  }[];
  const names = await staffNames(rows.map((r) => r.staff_id));
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    status: r.status,
    fulfillment: r.fulfillment,
    tableLabel: r.table_label,
    isRound: r.tab_id !== null,
    sentAt: r.accepted_at ?? r.created_at,
    staffName: r.staff_id ? (names.get(r.staff_id) ?? null) : null,
    notes: r.notes,
    items: mapItems(r.order_items),
  }));
}

export interface PrintableRound {
  id: string;
  code: string;
  status: OrderStatus;
  tableLabel: string | null;
  createdAt: string;
  staffName: string | null;
  notes: string | null;
  items: RoundItem[];
}

/** Rodadas dos garçons das últimas horas, com itens: o que o computador do caixa imprime. */
export async function getRecentRounds(hours = 6): Promise<PrintableRound[]> {
  const db = createAdminClient();
  const since = new Date(Date.now() - hours * 3_600_000).toISOString();
  const { data, error } = await db
    .from('orders')
    .select(`id, code, status, table_label, staff_id, notes, created_at, ${ITEMS_SELECT}`)
    .not('tab_id', 'is', null)
    .gte('created_at', since)
    .order('created_at', { ascending: true })
    .limit(300);
  if (error) throw error;
  const rows = (data ?? []) as unknown as {
    id: string;
    code: string;
    status: OrderStatus;
    table_label: string | null;
    staff_id: string | null;
    notes: string | null;
    created_at: string;
    order_items: ItemRow[];
  }[];
  const names = await staffNames(rows.map((r) => r.staff_id));
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    status: r.status,
    tableLabel: r.table_label,
    createdAt: r.created_at,
    staffName: r.staff_id ? (names.get(r.staff_id) ?? null) : null,
    notes: r.notes,
    items: mapItems(r.order_items),
  }));
}

/** Papel da impressora (58/80 mm), se imprime sozinho e o nome da casa no cabeçalho do papel. */
export async function getPrintSettings(): Promise<{ paperMm: 58 | 80; autoPrint: boolean; businessName: string }> {
  const { data } = await createAdminClient().from('business_settings').select('print_paper_mm, auto_print_rounds, business_name').eq('id', 1).maybeSingle();
  return {
    paperMm: data?.print_paper_mm === 58 ? 58 : 80,
    autoPrint: data?.auto_print_rounds ?? true,
    businessName: data?.business_name ?? 'Alcinão',
  };
}

export interface TabPaymentRow {
  method: TabPaymentMethod;
  amount: Cents;
  received: Cents | null;
}

export interface ClosedTabSummary {
  id: string;
  tableLabel: string;
  status: 'closed' | 'cancelled';
  openedAt: string;
  closedAt: string;
  total: Cents;
  change: Cents;
  payments: TabPaymentRow[];
  waiterName: string | null;
  closedByName: string | null;
  cancelNote: string | null;
}

type ClosedRow = {
  id: string;
  status: 'closed' | 'cancelled';
  opened_at: string;
  closed_at: string;
  total: string | number | null;
  change_given: string | number | null;
  cancel_note: string | null;
  opened_by: string | null;
  closed_by: string | null;
  dining_tables: { label: string } | null;
  tab_payments: { method: TabPaymentMethod; amount: string | number; received: string | number | null; id: number }[];
};
const CLOSED_SELECT =
  'id, status, opened_at, closed_at, total, change_given, cancel_note, opened_by, closed_by, dining_tables(label), tab_payments(id, method, amount, received)';

function mapClosed(row: ClosedRow, names: Map<string, string>): ClosedTabSummary {
  return {
    id: row.id,
    tableLabel: row.dining_tables?.label ?? 'Mesa',
    status: row.status,
    openedAt: row.opened_at,
    closedAt: row.closed_at,
    total: money(row.total),
    change: money(row.change_given),
    payments: [...row.tab_payments]
      .sort((a, b) => a.id - b.id)
      .map((p) => ({ method: p.method, amount: money(p.amount), received: p.received === null ? null : money(p.received) })),
    waiterName: row.opened_by ? (names.get(row.opened_by) ?? null) : null,
    closedByName: row.closed_by ? (names.get(row.closed_by) ?? null) : null,
    cancelNote: row.cancel_note,
  };
}

/** Contas fechadas e canceladas no período (mais recentes primeiro). */
export async function getClosedTabs(from: string, to: string): Promise<ClosedTabSummary[]> {
  const { data, error } = await createAdminClient()
    .from('table_tabs')
    .select(CLOSED_SELECT)
    .in('status', ['closed', 'cancelled'])
    .gte('closed_at', from)
    .lt('closed_at', to)
    .order('closed_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  const rows = (data ?? []) as unknown as ClosedRow[];
  const names = await staffNames(rows.flatMap((r) => [r.opened_by, r.closed_by]));
  return rows.map((r) => mapClosed(r, names));
}

/** Uma conta encerrada com os pedidos, itens e pagamentos (recibo). */
export async function getClosedTab(tabId: string): Promise<(ClosedTabSummary & { tableId: string; rounds: Round[] }) | null> {
  const { data, error } = await createAdminClient()
    .from('table_tabs')
    .select(`${CLOSED_SELECT}, table_id`)
    .eq('id', tabId)
    .in('status', ['closed', 'cancelled'])
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as ClosedRow & { table_id: string };
  const { rounds, names } = await loadRounds(row.id, [row.opened_by, row.closed_by]);
  return { ...mapClosed(row, names), tableId: row.table_id, rounds };
}
