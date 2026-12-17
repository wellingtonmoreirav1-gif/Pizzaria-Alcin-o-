-- =============================================================================
-- Alcinão — Salão etapa 5: relatórios e painel contam a venda do salão só depois
-- que a conta é paga.
--
-- Regra (docs/ARQUITETURA.md → "Fechamento de conta"):
--   * No salão, a VENDA é a comanda (conta da mesa), não cada pedido do garçom.
--   * Comanda fechada (paga)  → venda concluída, com a data do pagamento.
--   * Comanda aberta / conta pedida → em aberto (não entra no faturamento).
--   * Comanda cancelada → cancelada.
--   * Itens vendidos (mais vendidos, categorias, vendidos juntos) só contam quando a
--     comanda já foi paga.
--   * Formas de pagamento do salão vêm dos pagamentos da conta (conta dividida conta
--     em cada forma usada).
--   * O painel inicial conta os pedidos do site separados das mesas.
-- =============================================================================

-- Vendas para relatório: pedidos do site (um por linha) + comandas do salão (uma por linha).
create or replace function public.report_sales(p_from timestamptz, p_to timestamptz)
returns table (
  sale_id uuid,
  is_tab boolean,
  status text,
  sale_at timestamptz,
  fulfillment text,
  payment_method text,
  cancel_reason text,
  gross_subtotal numeric,
  discount_total numeric,
  items_subtotal numeric,
  delivery_fee numeric,
  total numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, false, o.status::text, o.created_at, o.fulfillment::text, o.payment_method::text, o.cancel_reason::text,
         o.gross_subtotal, o.discount_total, o.items_subtotal, coalesce(o.delivery_fee, 0), o.total
  from public.orders o
  where o.tab_id is null and o.created_at >= p_from and o.created_at < p_to
  union all
  select t.id, true,
         case t.status when 'closed' then 'completed' when 'cancelled' then 'cancelled' else 'accepted' end,
         coalesce(t.closed_at, t.opened_at), 'salon', null,
         case when t.status = 'cancelled' then 'other' end,
         coalesce(r.gross, 0), coalesce(r.discount, 0), coalesce(r.items, 0), 0,
         coalesce(t.total, r.total, 0)
  from public.table_tabs t
  left join lateral (
    -- Comanda cancelada: o valor que foi cancelado. Nas outras: só o que não foi cancelado.
    select sum(o.gross_subtotal) as gross, sum(o.discount_total) as discount,
           sum(o.items_subtotal) as items, sum(o.total) as total
    from public.orders o
    where o.tab_id = t.id and (t.status = 'cancelled' or o.status <> 'cancelled')
  ) r on true
  where coalesce(t.closed_at, t.opened_at) >= p_from and coalesce(t.closed_at, t.opened_at) < p_to
$$;
revoke execute on function public.report_sales(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.report_sales(timestamptz, timestamptz) to service_role;

-- Pedido que conta como item vendido: concluído e, se for do salão, com a conta paga.
create or replace function public.order_is_sold(p_status public.order_status, p_tab_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_status = 'completed'
     and (p_tab_id is null or exists (select 1 from public.table_tabs t where t.id = p_tab_id and t.status = 'closed'))
$$;
revoke execute on function public.order_is_sold(public.order_status, uuid) from public, anon, authenticated;
grant execute on function public.order_is_sold(public.order_status, uuid) to service_role;

create or replace function public.report_overview(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform public.assert_report_access();
  select jsonb_build_object(
    'orders_registered', count(*) filter (where status <> 'cancelled'),
    'registered_value', coalesce(sum(total) filter (where status <> 'cancelled'), 0),
    'orders_open', count(*) filter (where status not in ('completed', 'cancelled')),
    'orders_completed', count(*) filter (where status = 'completed'),
    'orders_cancelled', count(*) filter (where status = 'cancelled'),
    'cancelled_value', coalesce(sum(total) filter (where status = 'cancelled'), 0),
    'gross_items', coalesce(sum(gross_subtotal) filter (where status = 'completed'), 0),
    'discounts', coalesce(sum(discount_total) filter (where status = 'completed'), 0),
    'net_items', coalesce(sum(items_subtotal) filter (where status = 'completed'), 0),
    'delivery_fees', coalesce(sum(delivery_fee) filter (where status = 'completed'), 0),
    'revenue', coalesce(sum(total) filter (where status = 'completed'), 0),
    'average_ticket', coalesce(round(avg(total) filter (where status = 'completed'), 2), 0),
    'salon_completed', count(*) filter (where is_tab and status = 'completed'),
    'salon_revenue', coalesce(sum(total) filter (where is_tab and status = 'completed'), 0),
    'salon_open', count(*) filter (where is_tab and status = 'accepted')
  ) into v
  from public.report_sales(p_from, p_to);
  return v;
end;
$$;

create or replace function public.report_sales_series(p_from timestamptz, p_to timestamptz, p_bucket text default 'day')
returns table (bucket date, orders_registered bigint, orders_completed bigint, orders_cancelled bigint, revenue numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text := public.business_tz();
begin
  perform public.assert_report_access();
  if p_bucket not in ('day', 'week', 'month') then
    raise exception 'invalid_bucket' using errcode = '22023';
  end if;
  return query
    select date_trunc(p_bucket, s.sale_at at time zone v_tz)::date as b,
           count(*) filter (where s.status <> 'cancelled'),
           count(*) filter (where s.status = 'completed'),
           count(*) filter (where s.status = 'cancelled'),
           coalesce(sum(s.total) filter (where s.status = 'completed'), 0)
    from public.report_sales(p_from, p_to) s
    group by b
    order by b;
end;
$$;

create or replace function public.report_top_products(p_from timestamptz, p_to timestamptz, p_limit integer default 20)
returns table (product_id uuid, product_name text, category_name text, quantity bigint, revenue numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_report_access();
  return query
    select i.product_id, max(i.product_name), max(i.category_name), sum(i.quantity)::bigint, sum(i.line_total)
    from public.order_items i join public.orders o on o.id = i.order_id
    where public.order_is_sold(o.status, o.tab_id) and o.created_at >= p_from and o.created_at < p_to
    group by i.product_id
    order by sum(i.quantity) desc, sum(i.line_total) desc
    limit least(greatest(p_limit, 1), 200);
end;
$$;

create or replace function public.report_categories(p_from timestamptz, p_to timestamptz)
returns table (category_name text, quantity bigint, revenue numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_report_access();
  return query
    select coalesce(i.category_name, 'Sem categoria'), sum(i.quantity)::bigint, sum(i.line_total)
    from public.order_items i join public.orders o on o.id = i.order_id
    where public.order_is_sold(o.status, o.tab_id) and o.created_at >= p_from and o.created_at < p_to
    group by 1
    order by 3 desc;
end;
$$;

create or replace function public.report_products_without_sales(p_from timestamptz, p_to timestamptz)
returns table (product_id uuid, product_name text, category_name text, is_available boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_report_access();
  return query
    select p.id, p.name, c.name, p.is_available
    from public.products p join public.categories c on c.id = p.category_id
    where p.deleted_at is null and p.is_active
      and not exists (
        select 1 from public.order_items i join public.orders o on o.id = i.order_id
        where i.product_id = p.id and public.order_is_sold(o.status, o.tab_id)
          and o.created_at >= p_from and o.created_at < p_to)
    order by c.sort_order, p.sort_order, p.name;
end;
$$;

create or replace function public.report_breakdown(p_from timestamptz, p_to timestamptz, p_dimension text)
returns table (dimension text, orders_registered bigint, orders_completed bigint, revenue numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_report_access();
  if p_dimension not in ('fulfillment', 'payment_method', 'cancel_reason') then
    raise exception 'invalid_dimension' using errcode = '22023';
  end if;
  if p_dimension = 'fulfillment' then
    return query
      select s.fulfillment, count(*) filter (where s.status <> 'cancelled'), count(*) filter (where s.status = 'completed'),
             coalesce(sum(s.total) filter (where s.status = 'completed'), 0)
      from public.report_sales(p_from, p_to) s
      group by 1 order by 2 desc, 1;
  elsif p_dimension = 'cancel_reason' then
    return query
      select s.cancel_reason, count(*), count(*) filter (where s.status = 'completed'), 0::numeric
      from public.report_sales(p_from, p_to) s
      where s.status = 'cancelled'
      group by 1 order by 2 desc, 1;
  else
    -- Site: a forma escolhida no pedido. Salão: cada pagamento da conta fechada.
    return query
      with lines as (
        select s.payment_method as dim, s.sale_id, s.status, s.total as amount
        from public.report_sales(p_from, p_to) s
        where not s.is_tab
        union all
        select p.method::text, s.sale_id, s.status, p.amount
        from public.report_sales(p_from, p_to) s
        join public.tab_payments p on p.tab_id = s.sale_id
        where s.is_tab and s.status = 'completed'
      )
      select l.dim, count(distinct l.sale_id) filter (where l.status <> 'cancelled'),
             count(distinct l.sale_id) filter (where l.status = 'completed'),
             coalesce(sum(l.amount) filter (where l.status = 'completed'), 0)
      from lines l
      group by 1 order by 2 desc, 1;
  end if;
end;
$$;

create or replace function public.report_cancellations(p_from timestamptz, p_to timestamptz)
returns table (reason text, orders bigint, value numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_report_access();
  return query
    select coalesce(s.cancel_reason, 'other'), count(*), sum(s.total)
    from public.report_sales(p_from, p_to) s
    where s.status = 'cancelled'
    group by 1 order by 2 desc;
end;
$$;

create or replace function public.report_bought_together(p_from timestamptz, p_to timestamptz, p_min_orders integer default 3)
returns table (product_a text, product_b text, orders_together bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_report_access();
  return query
    with items as (
      -- No salão, a "compra" é a comanda inteira (todos os pedidos da mesa).
      select distinct coalesce(o.tab_id, o.id) as sale_id, i.product_id, i.product_name
      from public.order_items i join public.orders o on o.id = i.order_id
      where public.order_is_sold(o.status, o.tab_id) and o.created_at >= p_from and o.created_at < p_to
        and i.product_id is not null
    )
    select a.product_name, b.product_name, count(*)::bigint
    from items a join items b on a.sale_id = b.sale_id and a.product_id < b.product_id
    group by a.product_name, b.product_name
    having count(*) >= greatest(p_min_orders, 2)
    order by 3 desc
    limit 30;
end;
$$;

-- Painel do dia: pedidos do site (as rodadas do salão ficam na tela do salão) + mesas.
create or replace function public.dashboard_today()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text := public.business_tz();
  v_start timestamptz := date_trunc('day', now() at time zone v_tz) at time zone v_tz;
  v_week timestamptz := date_trunc('week', now() at time zone v_tz) at time zone v_tz;
  v_month timestamptz := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  v_counts jsonb;
  v_salon jsonb;
  v_money jsonb := '{}'::jsonb;
begin
  if not public.is_staff() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'today_total', count(*),
    'registered', count(*) filter (where status = 'registered'),
    'customer_confirmed', count(*) filter (where status = 'customer_confirmed'),
    'accepted', count(*) filter (where status = 'accepted'),
    'preparing', count(*) filter (where status = 'preparing'),
    'ready', count(*) filter (where status = 'ready'),
    'out_for_delivery', count(*) filter (where status = 'out_for_delivery'),
    'completed', count(*) filter (where status = 'completed'),
    'cancelled', count(*) filter (where status = 'cancelled'),
    'pending_fee', count(*) filter (where fulfillment = 'delivery' and delivery_fee_status <> 'confirmed'
                                    and status not in ('completed', 'cancelled')),
    'needs_approval', count(*) filter (where needs_customer_approval and status not in ('completed', 'cancelled'))
  ) into v_counts
  from public.orders where created_at >= v_start and tab_id is null;

  select jsonb_build_object(
    'tabs_open', (select count(*) from public.table_tabs where status in ('open', 'closing')),
    'tabs_closed_today', (select count(*) from public.table_tabs where status = 'closed' and closed_at >= v_start)
  ) into v_salon;

  if public.has_role('admin', 'manager') then
    select jsonb_build_object(
      'revenue_today', coalesce(sum(total) filter (where status = 'completed' and sale_at >= v_start), 0),
      'revenue_week', coalesce(sum(total) filter (where status = 'completed' and sale_at >= v_week), 0),
      'revenue_month', coalesce(sum(total) filter (where status = 'completed' and sale_at >= v_month), 0),
      'registered_value_today', coalesce(sum(total) filter (where status <> 'cancelled' and sale_at >= v_start), 0),
      'average_ticket_month', coalesce(round(avg(total) filter (where status = 'completed' and sale_at >= v_month), 2), 0),
      'salon_revenue_today', coalesce(sum(total) filter (where is_tab and status = 'completed' and sale_at >= v_start), 0)
    ) into v_money
    from public.report_sales(least(v_start, v_week, v_month), now() + interval '1 day');
  end if;
  return v_counts || v_salon || v_money || jsonb_build_object('can_see_money', public.has_role('admin', 'manager'));
end;
$$;

-- Vitrine "mais vendidos" do site: mesma regra (salão só conta com a conta paga).
create or replace function public.public_best_sellers(p_limit integer default 8)
returns table (product_id uuid, rank integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer;
  v_min integer;
  v_orders integer;
begin
  select best_sellers_days, best_sellers_min_orders into v_days, v_min
  from public.business_settings where id = 1;
  select count(*) into v_orders from public.orders o
  where public.order_is_sold(o.status, o.tab_id) and o.created_at > now() - make_interval(days => v_days);
  if v_orders < v_min then
    return;
  end if;
  return query
    select i.product_id, (row_number() over (order by sum(i.quantity) desc))::integer
    from public.order_items i
    join public.orders o on o.id = i.order_id
    join public.products p on p.id = i.product_id
    where public.order_is_sold(o.status, o.tab_id)
      and o.created_at > now() - make_interval(days => v_days)
      and p.is_active and p.deleted_at is null
    group by i.product_id
    order by sum(i.quantity) desc
    limit least(greatest(p_limit, 1), 24);
end;
$$;
