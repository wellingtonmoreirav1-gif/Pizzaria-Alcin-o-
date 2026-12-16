-- =============================================================================
-- Alcinão — Salão, etapa 1: mesas, comandas, pagamentos e permissões — Issue #56
--
-- Modelo (sem duplicar o que já existe):
--   * dining_tables  — mesas cadastradas no painel (número ou nome).
--   * table_tabs     — comanda de uma mesa; no máximo UMA aberta por mesa (índice único).
--   * orders         — cada envio do garçom é uma RODADA: um pedido "no local" ligado à
--                      comanda (tab_id), com o garçom (staff_id). Reaproveita itens, opções,
--                      fotografia de preços, histórico de status e o código ALC-XXXXXX.
--   * tab_payments   — pagamentos do fechamento (pode dividir); sem taxa de serviço.
--
-- Papéis: garçom (waiter) e cozinha (kitchen) NÃO entram nas áreas do escritório. Por isso
-- is_staff() passa a significar "equipe do escritório" (admin, gerente, atendente) e as
-- funções que aceitavam "qualquer papel" foram ajustadas.
--
-- Rodadas são gravadas só pelo servidor (chave secreta), depois de conferir o papel na
-- sessão e recalcular os preços (lib/pricing), igual ao pedido do site.
-- =============================================================================

-- ---------------------------------------------------------------- papéis
-- Equipe do escritório: o que antes era "qualquer papel" (pedidos com dados pessoais,
-- itens inativos do cardápio, operação do dia, painel).
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('admin', 'manager', 'attendant')
$$;

-- Quem atende o salão (abre mesa, lança rodadas, vê comandas).
create or replace function public.is_floor_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('admin', 'manager', 'attendant', 'waiter')
$$;

-- Quem recebe avisos em tempo real e lê as mesas (salão e cozinha).
create or replace function public.is_operation_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('admin', 'manager', 'attendant', 'waiter', 'kitchen')
$$;

revoke execute on function public.is_floor_staff() from public;
revoke execute on function public.is_operation_staff() from public;
grant execute on function public.is_floor_staff() to anon, authenticated, service_role;
grant execute on function public.is_operation_staff() to anon, authenticated, service_role;

-- ---------------------------------------------------------------- configuração da impressão
alter table public.business_settings
  add column if not exists print_paper_mm smallint not null default 80,
  add column if not exists auto_print_rounds boolean not null default true;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'business_settings_print_paper_mm_check') then
    alter table public.business_settings add constraint business_settings_print_paper_mm_check check (print_paper_mm in (58, 80));
  end if;
end $$;
comment on column public.business_settings.print_paper_mm is 'Largura do papel da impressora térmica do caixa (58 ou 80 mm).';
comment on column public.business_settings.auto_print_rounds is 'Imprimir sozinho cada rodada dos garçons no computador do caixa.';

-- ---------------------------------------------------------------- mesas
create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  -- Cabe em orders.table_label (até 20 caracteres).
  label text not null check (char_length(btrim(label)) between 1 and 20),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists dining_tables_label_unique on public.dining_tables (lower(btrim(label))) where deleted_at is null;
drop trigger if exists dining_tables_updated_at on public.dining_tables;
create trigger dining_tables_updated_at before update on public.dining_tables
  for each row execute function public.set_updated_at();
drop trigger if exists dining_tables_audit on public.dining_tables;
create trigger dining_tables_audit after insert or update or delete on public.dining_tables
  for each row execute function public.audit_trigger();
comment on table public.dining_tables is 'Mesas do salão, cadastradas no painel (Painel → Mesas).';

-- ---------------------------------------------------------------- comandas
create table if not exists public.table_tabs (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.dining_tables (id) on delete restrict,
  -- open = ocupada · closing = conta pedida · closed = paga · cancelled = cancelada sem consumo
  status text not null default 'open' check (status in ('open', 'closing', 'closed', 'cancelled')),
  opened_by uuid references auth.users (id) on delete set null,
  opened_at timestamptz not null default now(),
  bill_requested_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  closed_at timestamptz,
  total numeric(10, 2) check (total is null or total >= 0),
  paid_total numeric(10, 2) check (paid_total is null or paid_total >= 0),
  change_given numeric(10, 2) check (change_given is null or change_given >= 0),
  cancel_note text check (cancel_note is null or char_length(cancel_note) <= 300),
  updated_at timestamptz not null default now(),
  check ((status in ('closed', 'cancelled')) = (closed_at is not null)),
  check (status <> 'closed' or (total is not null and paid_total = total))
);
-- Uma comanda aberta por mesa: dois garçons abrindo a mesma mesa ao mesmo tempo dão na mesma.
create unique index if not exists table_tabs_one_open_per_table on public.table_tabs (table_id) where status in ('open', 'closing');
create index if not exists table_tabs_closed_idx on public.table_tabs (closed_at desc) where closed_at is not null;
drop trigger if exists table_tabs_updated_at on public.table_tabs;
create trigger table_tabs_updated_at before update on public.table_tabs
  for each row execute function public.set_updated_at();
comment on table public.table_tabs is 'Comanda de uma mesa. As rodadas são pedidos (orders.tab_id).';

-- ---------------------------------------------------------------- pagamentos da comanda
create table if not exists public.tab_payments (
  id bigint generated always as identity primary key,
  tab_id uuid not null references public.table_tabs (id) on delete cascade,
  method public.payment_method not null check (method <> 'on_delivery'),
  amount numeric(10, 2) not null check (amount > 0),
  -- Dinheiro: quanto o cliente entregou (para o troco).
  received numeric(10, 2) check (received is null or received >= amount),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (method = 'cash' or received is null)
);
create index if not exists tab_payments_tab_idx on public.tab_payments (tab_id);

-- ---------------------------------------------------------------- rodadas (pedidos ligados à comanda)
alter table public.orders
  add column if not exists tab_id uuid references public.table_tabs (id) on delete restrict,
  add column if not exists staff_id uuid references auth.users (id) on delete set null;
create index if not exists orders_tab_idx on public.orders (tab_id, created_at) where tab_id is not null;
create index if not exists orders_kitchen_idx on public.orders (status, created_at) where status in ('accepted', 'preparing', 'ready');

-- Rodada não tem cliente identificado nem forma de pagamento (paga no fechamento da comanda).
alter table public.orders alter column payment_method drop not null;
do $$
declare
  c record;
begin
  -- Troca a regra "nome e telefone obrigatórios" (nome gerado pelo Postgres) por uma que libera as rodadas.
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%anonymized_at IS NOT NULL) OR ((customer_name IS NOT NULL) AND (customer_phone IS NOT NULL%'
      and pg_get_constraintdef(oid) not ilike '%tab_id%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  if not exists (select 1 from pg_constraint where conname = 'orders_customer_or_tab') then
    alter table public.orders add constraint orders_customer_or_tab check (
      anonymized_at is not null or tab_id is not null or (customer_name is not null and customer_phone is not null)
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_payment_or_tab') then
    alter table public.orders add constraint orders_payment_or_tab check (payment_method is not null or tab_id is not null);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_tab_is_dine_in') then
    alter table public.orders add constraint orders_tab_is_dine_in check (tab_id is null or fulfillment = 'dine_in');
  end if;
end $$;
comment on column public.orders.tab_id is 'Rodada do salão: comanda (table_tabs) a que o pedido pertence.';
comment on column public.orders.staff_id is 'Rodada do salão: garçom (ou equipe) que lançou o pedido.';

-- ---------------------------------------------------------------- itens do pedido (compartilhado)
-- Grava itens e opções de um pedido (usado pelo pedido do site e pelas rodadas do salão).
-- Devolve a soma dos itens, para conferência.
create or replace function public.insert_order_lines(p_order_id uuid, p_items jsonb)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_opt jsonb;
  v_item_id uuid;
  v_idx integer := 0;
  v_opt_idx integer;
  v_sum numeric(10, 2) := 0;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'order_without_items' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_idx := v_idx + 1;
    insert into public.order_items (
      order_id, product_id, variant_id, category_id, promotion_id, product_kind, product_name,
      variant_name, category_name, quantity, unit_regular_price, unit_discount, unit_price,
      line_total, notes, pricing_detail, sort_order
    ) values (
      p_order_id,
      (v_item ->> 'product_id')::uuid,
      nullif(v_item ->> 'variant_id', '')::uuid,
      nullif(v_item ->> 'category_id', '')::uuid,
      nullif(v_item ->> 'promotion_id', '')::uuid,
      (v_item ->> 'product_kind')::public.product_kind,
      v_item ->> 'product_name',
      v_item ->> 'variant_name',
      v_item ->> 'category_name',
      (v_item ->> 'quantity')::integer,
      (v_item ->> 'unit_regular_price')::numeric,
      (v_item ->> 'unit_discount')::numeric,
      (v_item ->> 'unit_price')::numeric,
      (v_item ->> 'line_total')::numeric,
      v_item ->> 'notes',
      coalesce(v_item -> 'pricing_detail', '{}'::jsonb),
      v_idx
    )
    returning id into v_item_id;
    v_sum := v_sum + (v_item ->> 'line_total')::numeric;

    v_opt_idx := 0;
    for v_opt in select * from jsonb_array_elements(coalesce(v_item -> 'options', '[]'::jsonb)) loop
      v_opt_idx := v_opt_idx + 1;
      insert into public.order_item_options (
        order_item_id, group_id, option_value_id, group_kind, group_name, value_name, price, sort_order
      ) values (
        v_item_id,
        (v_opt ->> 'group_id')::uuid,
        (v_opt ->> 'option_value_id')::uuid,
        (v_opt ->> 'group_kind')::public.option_group_kind,
        v_opt ->> 'group_name',
        v_opt ->> 'value_name',
        (v_opt ->> 'price')::numeric,
        v_opt_idx
      );
    end loop;
  end loop;
  return v_sum;
end;
$$;
revoke execute on function public.insert_order_lines(uuid, jsonb) from public, anon, authenticated;

-- Pedido do site: igual ao anterior, agora gravando os itens pela função compartilhada.
create or replace function public.create_order(p_order jsonb)
returns table (order_id uuid, order_code text, created boolean, stored_request_hash text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.orders;
  v_order_id uuid;
  v_code text;
  v_attempt integer := 0;
begin
  select * into v_existing from public.orders where idempotency_key = (p_order ->> 'idempotency_key')::uuid;
  if found then
    return query select v_existing.id, v_existing.code, false, v_existing.request_hash;
    return;
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := public.generate_order_code();
    begin
      insert into public.orders (
        code, idempotency_key, request_hash, customer_id, customer_name, customer_phone,
        fulfillment, service_shift,
        address_street, address_number, address_neighborhood, address_complement, address_reference,
        address_city, address_state, address_postal_code, delivery_zone_id,
        latitude, longitude, location_accuracy_m, location_source, table_label,
        payment_method, cash_change_for, notes,
        gross_subtotal, discount_total, items_subtotal, delivery_fee, delivery_fee_status,
        total, submitted_total, approved_total, ip_hash
      ) values (
        v_code,
        (p_order ->> 'idempotency_key')::uuid,
        p_order ->> 'request_hash',
        nullif(p_order ->> 'customer_id', '')::uuid,
        p_order ->> 'customer_name',
        p_order ->> 'customer_phone',
        (p_order ->> 'fulfillment')::public.fulfillment_type,
        nullif(p_order ->> 'service_shift', '')::public.service_shift,
        p_order ->> 'address_street',
        p_order ->> 'address_number',
        p_order ->> 'address_neighborhood',
        p_order ->> 'address_complement',
        p_order ->> 'address_reference',
        p_order ->> 'address_city',
        p_order ->> 'address_state',
        p_order ->> 'address_postal_code',
        nullif(p_order ->> 'delivery_zone_id', '')::uuid,
        (p_order ->> 'latitude')::numeric,
        (p_order ->> 'longitude')::numeric,
        (p_order ->> 'location_accuracy_m')::integer,
        p_order ->> 'location_source',
        p_order ->> 'table_label',
        (p_order ->> 'payment_method')::public.payment_method,
        (p_order ->> 'cash_change_for')::numeric,
        p_order ->> 'notes',
        (p_order ->> 'gross_subtotal')::numeric,
        (p_order ->> 'discount_total')::numeric,
        (p_order ->> 'items_subtotal')::numeric,
        (p_order ->> 'delivery_fee')::numeric,
        (p_order ->> 'delivery_fee_status')::public.delivery_fee_status,
        (p_order ->> 'total')::numeric,
        (p_order ->> 'total')::numeric,
        case when (p_order ->> 'fulfillment') <> 'delivery' then (p_order ->> 'total')::numeric end,
        p_order ->> 'ip_hash'
      )
      returning id into v_order_id;
      exit;
    exception
      when unique_violation then
        -- Corrida com a mesma chave de idempotência: devolve o pedido já criado.
        select * into v_existing from public.orders where idempotency_key = (p_order ->> 'idempotency_key')::uuid;
        if found then
          return query select v_existing.id, v_existing.code, false, v_existing.request_hash;
          return;
        end if;
        if v_attempt >= 8 then
          raise;
        end if;
    end;
  end loop;

  perform public.insert_order_lines(v_order_id, p_order -> 'items');

  insert into public.order_status_history (order_id, from_status, to_status, note)
  values (v_order_id, null, 'registered', 'Pedido registrado pelo site');

  return query select v_order_id, v_code, true, p_order ->> 'request_hash';
end;
$$;

-- ---------------------------------------------------------------- status dos pedidos
-- Escritório: como antes. Cozinha: "em preparo" e "pronto" (site e salão) e "entregue" nas
-- rodadas. Garçom: só rodadas — "entregue" e cancelar a própria rodada ainda não iniciada.
-- Rodada de comanda já fechada não muda mais.
create or replace function public.update_order_status(
  p_order_id uuid,
  p_to public.order_status,
  p_note text default null,
  p_cancel_reason public.cancel_reason default null
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := public.current_app_role();
  v_order public.orders;
  v_tab_status text;
begin
  if v_role is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_role in ('waiter', 'kitchen') and not (
    (v_role = 'kitchen' and p_to in ('preparing', 'ready'))
    or (v_order.tab_id is not null and p_to = 'completed')
    or (v_role = 'waiter' and v_order.tab_id is not null and p_to = 'cancelled'
        and v_order.status = 'accepted' and v_order.staff_id = auth.uid())
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if v_order.tab_id is not null then
    select status into v_tab_status from public.table_tabs where id = v_order.tab_id;
    if v_tab_status not in ('open', 'closing') then
      raise exception 'tab_closed' using errcode = '22023';
    end if;
  end if;
  if not (p_to = any (public.allowed_next_statuses(v_order.status, v_order.fulfillment))) then
    raise exception 'invalid_transition' using errcode = '22023',
      detail = format('%s -> %s', v_order.status, p_to);
  end if;
  if p_to = 'accepted' and v_order.fulfillment = 'delivery' and v_order.delivery_fee_status <> 'confirmed' then
    raise exception 'delivery_fee_not_confirmed' using errcode = '22023';
  end if;
  if p_to = 'accepted' and v_order.needs_customer_approval then
    raise exception 'customer_approval_pending' using errcode = '22023';
  end if;
  if p_to = 'cancelled' and p_cancel_reason is null then
    raise exception 'cancel_reason_required' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note) > 300 then
    raise exception 'note_too_long' using errcode = '22023';
  end if;

  update public.orders set
    status = p_to,
    customer_confirmed_at = case when p_to = 'customer_confirmed' then now() else customer_confirmed_at end,
    accepted_at = case when p_to = 'accepted' then now() else accepted_at end,
    completed_at = case when p_to = 'completed' then now() else completed_at end,
    cancelled_at = case when p_to = 'cancelled' then now() else cancelled_at end,
    cancel_reason = case when p_to = 'cancelled' then p_cancel_reason else cancel_reason end,
    cancel_note = case when p_to = 'cancelled' then p_note else cancel_note end
  where id = p_order_id
  returning * into v_order;

  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by, changed_by_role)
  select p_order_id, h.to_status, p_to, p_note, auth.uid(), v_role
  from (select to_status from public.order_status_history where order_id = p_order_id
        order by created_at desc, id desc limit 1) h;

  return v_order;
end;
$$;

-- Taxa de entrega: só a equipe do escritório (garçom e cozinha não). Igual à anterior, com
-- a conferência do papel ajustada.
create or replace function public.set_delivery_fee(
  p_order_id uuid,
  p_fee numeric,
  p_confirm boolean default true,
  p_note text default null
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := public.current_app_role();
  v_order public.orders;
  v_new_status public.delivery_fee_status := case when p_confirm then 'confirmed' else 'estimated' end;
  v_new_total numeric(10, 2);
  v_reference_total numeric(10, 2);
begin
  if v_role is null or v_role not in ('admin', 'manager', 'attendant') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000 then
    raise exception 'invalid_fee' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_order.fulfillment <> 'delivery' then
    raise exception 'not_a_delivery_order' using errcode = '22023';
  end if;
  if v_order.status in ('completed', 'cancelled') then
    raise exception 'order_closed' using errcode = '22023';
  end if;
  -- Depois que o pedido foi aceito com a taxa confirmada, só gerente/admin altera, com justificativa.
  if v_order.delivery_fee_status = 'confirmed'
     and v_order.status in ('accepted', 'preparing', 'ready', 'out_for_delivery') then
    if v_role not in ('admin', 'manager') then
      raise exception 'fee_locked' using errcode = '42501';
    end if;
    if coalesce(trim(p_note), '') = '' then
      raise exception 'note_required' using errcode = '22023';
    end if;
  end if;

  v_new_total := v_order.items_subtotal + p_fee;
  v_reference_total := coalesce(v_order.approved_total, v_order.submitted_total);

  insert into public.order_adjustments (
    order_id, kind, old_fee, new_fee, old_fee_status, new_fee_status, old_total, new_total, note, created_by
  ) values (
    p_order_id, 'delivery_fee', v_order.delivery_fee, p_fee, v_order.delivery_fee_status, v_new_status,
    v_order.total, v_new_total, p_note, auth.uid()
  );

  update public.orders set
    delivery_fee = p_fee,
    delivery_fee_status = v_new_status,
    total = v_new_total,
    -- O cliente precisa aprovar quando o total muda em relação ao que ele viu/aprovou.
    needs_customer_approval = (v_new_total <> v_reference_total)
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- ---------------------------------------------------------------- funções do salão (só o servidor)
-- Abre a comanda da mesa ou devolve a que já está aberta.
create or replace function public.salao_open_tab(p_table_id uuid, p_actor uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.dining_tables where id = p_table_id and is_active and deleted_at is null) then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;
  select id into v_id from public.table_tabs where table_id = p_table_id and status in ('open', 'closing');
  if found then
    return v_id;
  end if;
  begin
    insert into public.table_tabs (table_id, opened_by) values (p_table_id, p_actor) returning id into v_id;
  exception
    when unique_violation then
      -- Outro garçom abriu a mesma mesa no mesmo instante: usa a comanda dele.
      select id into v_id from public.table_tabs where table_id = p_table_id and status in ('open', 'closing');
  end;
  return v_id;
end;
$$;

-- Lança uma rodada na comanda (preços já recalculados pelo servidor). Idempotente.
create or replace function public.salao_add_round(p_round jsonb)
returns table (order_id uuid, order_code text, created boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tab public.table_tabs;
  v_label text;
  v_existing public.orders;
  v_order_id uuid;
  v_code text;
  v_attempt integer := 0;
  v_sum numeric(10, 2);
  v_key uuid := (p_round ->> 'idempotency_key')::uuid;
begin
  select * into v_existing from public.orders where idempotency_key = v_key;
  if found then
    if v_existing.tab_id is distinct from (p_round ->> 'tab_id')::uuid then
      raise exception 'idempotency_conflict' using errcode = '22023';
    end if;
    return query select v_existing.id, v_existing.code, false;
    return;
  end if;

  -- Trava a comanda: fechamento e rodada nunca acontecem ao mesmo tempo.
  select * into v_tab from public.table_tabs where id = (p_round ->> 'tab_id')::uuid for update;
  if not found then
    raise exception 'tab_not_found' using errcode = 'P0002';
  end if;
  if v_tab.status not in ('open', 'closing') then
    raise exception 'tab_closed' using errcode = '22023';
  end if;
  select btrim(label) into v_label from public.dining_tables where id = v_tab.table_id;

  loop
    v_attempt := v_attempt + 1;
    v_code := public.generate_order_code();
    begin
      insert into public.orders (
        code, idempotency_key, request_hash, fulfillment, status, service_shift, table_label, notes,
        gross_subtotal, discount_total, items_subtotal, delivery_fee, delivery_fee_status,
        total, submitted_total, approved_total, accepted_at, tab_id, staff_id
      ) values (
        v_code, v_key, p_round ->> 'request_hash', 'dine_in', 'accepted',
        nullif(p_round ->> 'service_shift', '')::public.service_shift,
        v_label, nullif(p_round ->> 'notes', ''),
        (p_round ->> 'gross_subtotal')::numeric,
        (p_round ->> 'discount_total')::numeric,
        (p_round ->> 'items_subtotal')::numeric,
        null, 'not_applicable',
        (p_round ->> 'total')::numeric, (p_round ->> 'total')::numeric, (p_round ->> 'total')::numeric,
        now(), v_tab.id, (p_round ->> 'staff_id')::uuid
      )
      returning id into v_order_id;
      exit;
    exception
      when unique_violation then
        select * into v_existing from public.orders where idempotency_key = v_key;
        if found then
          return query select v_existing.id, v_existing.code, false;
          return;
        end if;
        if v_attempt >= 8 then
          raise;
        end if;
    end;
  end loop;

  v_sum := public.insert_order_lines(v_order_id, p_round -> 'items');
  if v_sum <> (p_round ->> 'items_subtotal')::numeric then
    raise exception 'round_total_mismatch' using errcode = '22023';
  end if;

  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by, changed_by_role)
  values (v_order_id, null, 'accepted', 'Lançado no salão',
          (p_round ->> 'staff_id')::uuid, nullif(p_round ->> 'staff_role', '')::public.app_role);

  -- Mais pedidos depois de pedir a conta: a mesa volta a "ocupada".
  if v_tab.status = 'closing' then
    update public.table_tabs set status = 'open', bill_requested_at = null where id = v_tab.id;
  end if;

  return query select v_order_id, v_code, true;
end;
$$;

-- Cliente pediu a conta (mesa fica cinza até o pagamento).
create or replace function public.salao_request_bill(p_tab_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.table_tabs set status = 'closing', bill_requested_at = now()
  where id = p_tab_id and status = 'open';
  if not found and not exists (select 1 from public.table_tabs where id = p_tab_id and status = 'closing') then
    raise exception 'tab_closed' using errcode = '22023';
  end if;
end;
$$;

-- Fecha a conta: os pagamentos precisam somar exatamente o consumo. Libera a mesa.
-- p_payments: [{ "method": "pix" | "cash" | "credit_card" | "debit_card", "amount": 50.00, "received": 100.00 }]
create or replace function public.salao_close_tab(p_tab_id uuid, p_payments jsonb, p_actor uuid, p_actor_role public.app_role)
returns public.table_tabs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tab public.table_tabs;
  v_total numeric(10, 2);
  v_paid numeric(10, 2) := 0;
  v_change numeric(10, 2) := 0;
  v_pay jsonb;
  v_method public.payment_method;
  v_amount numeric;
  v_received numeric;
begin
  select * into v_tab from public.table_tabs where id = p_tab_id for update;
  if not found then
    raise exception 'tab_not_found' using errcode = 'P0002';
  end if;
  if v_tab.status not in ('open', 'closing') then
    raise exception 'tab_closed' using errcode = '22023';
  end if;
  if exists (select 1 from public.orders where tab_id = p_tab_id and status in ('accepted', 'preparing')) then
    raise exception 'rounds_in_kitchen' using errcode = '22023';
  end if;
  select coalesce(sum(total), 0) into v_total from public.orders where tab_id = p_tab_id and status <> 'cancelled';
  if v_total = 0 then
    raise exception 'tab_empty' using errcode = '22023';
  end if;
  if jsonb_typeof(p_payments) <> 'array' or jsonb_array_length(p_payments) = 0 or jsonb_array_length(p_payments) > 20 then
    raise exception 'payments_required' using errcode = '22023';
  end if;

  for v_pay in select * from jsonb_array_elements(p_payments) loop
    v_method := (v_pay ->> 'method')::public.payment_method;
    v_amount := (v_pay ->> 'amount')::numeric;
    v_received := nullif(v_pay ->> 'received', '')::numeric;
    if v_method = 'on_delivery' or v_amount is null or v_amount <= 0 or v_amount <> round(v_amount, 2) then
      raise exception 'invalid_payment' using errcode = '22023';
    end if;
    if v_received is not null and (v_method <> 'cash' or v_received < v_amount or v_received <> round(v_received, 2)) then
      raise exception 'invalid_payment' using errcode = '22023';
    end if;
    insert into public.tab_payments (tab_id, method, amount, received, created_by)
    values (p_tab_id, v_method, v_amount, v_received, p_actor);
    v_paid := v_paid + v_amount;
    v_change := v_change + coalesce(v_received - v_amount, 0);
  end loop;
  if v_paid <> v_total then
    raise exception 'payments_mismatch' using errcode = '22023',
      detail = format('consumo %s, pagamentos %s', v_total, v_paid);
  end if;

  -- O que estava pronto e não foi marcado como entregue conta como entregue no fechamento.
  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by, changed_by_role)
  select id, status, 'completed', 'Conta fechada', p_actor, p_actor_role
  from public.orders where tab_id = p_tab_id and status = 'ready';
  update public.orders set status = 'completed', completed_at = now()
  where tab_id = p_tab_id and status = 'ready';

  update public.table_tabs set
    status = 'closed', closed_at = now(), closed_by = p_actor,
    total = v_total, paid_total = v_paid, change_given = v_change
  where id = p_tab_id
  returning * into v_tab;
  return v_tab;
end;
$$;

-- Cancela a comanda (mesa aberta por engano). Com consumo, só gerente/admin e com motivo.
create or replace function public.salao_cancel_tab(p_tab_id uuid, p_actor uuid, p_actor_role public.app_role, p_note text default null)
returns public.table_tabs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tab public.table_tabs;
  v_has_rounds boolean;
begin
  select * into v_tab from public.table_tabs where id = p_tab_id for update;
  if not found then
    raise exception 'tab_not_found' using errcode = 'P0002';
  end if;
  if v_tab.status not in ('open', 'closing') then
    raise exception 'tab_closed' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note) > 300 then
    raise exception 'note_too_long' using errcode = '22023';
  end if;
  v_has_rounds := exists (select 1 from public.orders where tab_id = p_tab_id and status <> 'cancelled');
  if v_has_rounds then
    if p_actor_role not in ('admin', 'manager') then
      raise exception 'not_authorized' using errcode = '42501';
    end if;
    if coalesce(btrim(p_note), '') = '' then
      raise exception 'note_required' using errcode = '22023';
    end if;
    insert into public.order_status_history (order_id, from_status, to_status, note, changed_by, changed_by_role)
    select id, status, 'cancelled', p_note, p_actor, p_actor_role
    from public.orders where tab_id = p_tab_id and status <> 'cancelled';
    update public.orders set status = 'cancelled', cancelled_at = now(), cancel_reason = 'other', cancel_note = p_note
    where tab_id = p_tab_id and status <> 'cancelled';
  end if;

  update public.table_tabs set status = 'cancelled', closed_at = now(), closed_by = p_actor, cancel_note = nullif(btrim(p_note), '')
  where id = p_tab_id
  returning * into v_tab;
  return v_tab;
end;
$$;

revoke execute on function public.salao_open_tab(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.salao_add_round(jsonb) from public, anon, authenticated;
revoke execute on function public.salao_request_bill(uuid) from public, anon, authenticated;
revoke execute on function public.salao_close_tab(uuid, jsonb, uuid, public.app_role) from public, anon, authenticated;
revoke execute on function public.salao_cancel_tab(uuid, uuid, public.app_role, text) from public, anon, authenticated;
grant execute on function public.salao_open_tab(uuid, uuid) to service_role;
grant execute on function public.salao_add_round(jsonb) to service_role;
grant execute on function public.salao_request_bill(uuid) to service_role;
grant execute on function public.salao_close_tab(uuid, jsonb, uuid, public.app_role) to service_role;
grant execute on function public.salao_cancel_tab(uuid, uuid, public.app_role, text) to service_role;
grant execute on function public.insert_order_lines(uuid, jsonb) to service_role;

-- ---------------------------------------------------------------- segurança (RLS)
alter table public.dining_tables enable row level security;
alter table public.table_tabs enable row level security;
alter table public.tab_payments enable row level security;
-- O Supabase dá todos os acessos às tabelas novas por padrão: aqui fica só o necessário
-- (comandas e pagamentos mudam apenas pelas funções do servidor).
revoke all on public.dining_tables, public.table_tabs, public.tab_payments from anon, authenticated;
grant select, insert, update on public.dining_tables to authenticated;
grant select on public.table_tabs to authenticated;
grant select on public.tab_payments to authenticated;

drop policy if exists dining_tables_read on public.dining_tables;
create policy dining_tables_read on public.dining_tables for select to authenticated
  using (public.is_operation_staff());
drop policy if exists dining_tables_manager_insert on public.dining_tables;
create policy dining_tables_manager_insert on public.dining_tables for insert to authenticated
  with check (public.has_role('admin', 'manager'));
drop policy if exists dining_tables_manager_update on public.dining_tables;
create policy dining_tables_manager_update on public.dining_tables for update to authenticated
  using (public.has_role('admin', 'manager')) with check (public.has_role('admin', 'manager'));

drop policy if exists table_tabs_read on public.table_tabs;
create policy table_tabs_read on public.table_tabs for select to authenticated
  using (public.is_floor_staff());

drop policy if exists tab_payments_read on public.tab_payments;
create policy tab_payments_read on public.tab_payments for select to authenticated
  using (public.is_staff());

-- ---------------------------------------------------------------- tempo real
-- Aviso curto (o que mudou e o id, sem dados pessoais) no canal privado "alcinao:operacao".
-- As telas recebem o aviso e buscam os dados de novo pelo servidor, que confere o papel.
create or replace function public.salao_broadcast()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then
    return null;
  end if;
  v_id := case when tg_op = 'DELETE' then old.id::text else new.id::text end;
  begin
    perform realtime.send(
      jsonb_build_object('entity', tg_table_name, 'id', v_id, 'op', lower(tg_op)),
      'change', 'alcinao:operacao', true
    );
  exception
    when others then
      -- O aviso em tempo real nunca impede a gravação; as telas também conferem sozinhas.
      null;
  end;
  return null;
end;
$$;
revoke execute on function public.salao_broadcast() from public, anon, authenticated;

drop trigger if exists orders_broadcast on public.orders;
create trigger orders_broadcast after insert or update on public.orders
  for each row execute function public.salao_broadcast();
drop trigger if exists table_tabs_broadcast on public.table_tabs;
create trigger table_tabs_broadcast after insert or update on public.table_tabs
  for each row execute function public.salao_broadcast();
drop trigger if exists dining_tables_broadcast on public.dining_tables;
create trigger dining_tables_broadcast after insert or update on public.dining_tables
  for each row execute function public.salao_broadcast();

-- Só a equipe (escritório, salão e cozinha) escuta o canal privado.
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists alcinao_operacao_read on realtime.messages';
    execute $p$
      create policy alcinao_operacao_read on realtime.messages for select to authenticated
      using (realtime.topic() = 'alcinao:operacao' and public.is_operation_staff())
    $p$;
  end if;
end $$;
