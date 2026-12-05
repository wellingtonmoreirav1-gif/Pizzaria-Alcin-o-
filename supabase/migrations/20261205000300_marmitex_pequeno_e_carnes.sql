-- =============================================================================
-- Alcinão — Marmitex em 2 tamanhos e lasanha/panqueca como carne (pedido do dono em
-- 05/12/2026) — Issue #54
--   * Tamanhos: Pequeno R$ 25,00 e Grande R$ 29,90. As escolhas são as mesmas nos dois
--     (até 5 acompanhamentos do dia e 1 ou 2 carnes); muda só a quantidade de comida.
--   * Lasanha de carne e Panqueca de frango (sexta) saem dos acompanhamentos e entram em
--     "Carnes", no mesmo dia, contando como uma das carnes escolhidas.
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

create or replace function pg_temp.mx2_uid(p_key text)
returns uuid language sql immutable as $$
  select (substr(h, 1, 12) || '4' || substr(h, 14, 3) || '8' || substr(h, 18, 15))::uuid
  from (select md5('alcinao-cardapio:' || p_key) as h) s
$$;

-- Tamanho do marmitex (sem código de tamanho, como as bebidas).
create or replace function pg_temp.mx2_size(p_product uuid, p_name text, p_price numeric, p_sort integer)
returns void language plpgsql as $$
begin
  insert into public.product_variants (id, product_id, name, price, sort_order, max_flavors, flavor_price_rule, is_active, is_available)
  values (pg_temp.mx2_uid('tamanho:' || p_product || ':' || lower(p_name)), p_product, p_name, p_price, p_sort, 1, 'fixed', true, true)
  on conflict (id) do update set name = excluded.name, price = excluded.price, sort_order = excluded.sort_order,
    is_active = true, deleted_at = null;
end $$;

-- Carne servida só em alguns dias (mesmo formato de pg_temp.mx_option da migration do marmitex).
create or replace function pg_temp.mx2_meat(p_group uuid, p_name text, p_sort integer, p_weekdays smallint[])
returns void language plpgsql as $$
declare v_id uuid := pg_temp.mx2_uid('opcao:' || p_group || ':' || lower(p_name));
begin
  insert into public.option_values (id, group_id, name, price, price_confirmed, sort_order, is_active, is_available)
  values (v_id, p_group, p_name, 0, true, p_sort, true, true)
  on conflict (id) do update set name = excluded.name, price = 0, price_confirmed = true, sort_order = excluded.sort_order,
    is_active = true, deleted_at = null;
  delete from public.option_value_weekdays where option_value_id = v_id and not (weekday = any (p_weekdays));
  insert into public.option_value_weekdays (option_value_id, weekday)
  select v_id, d from unnest(p_weekdays) d
  on conflict do nothing;
end $$;

do $$
declare
  v_product uuid := (select id from public.products where slug = 'marmitex' and deleted_at is null);
  g_sides uuid;
  g_meat uuid;
begin
  if v_product is null then
    return;
  end if;
  g_sides := pg_temp.mx2_uid('grupo-produto:' || v_product || ':acompanhamentos');
  g_meat := pg_temp.mx2_uid('grupo-produto:' || v_product || ':carnes');

  -- Dois tamanhos; o preço passa a ser o de cada tamanho.
  perform pg_temp.mx2_size(v_product, 'Pequeno', 25.00, 1);
  perform pg_temp.mx2_size(v_product, 'Grande', 29.90, 2);
  update public.products
  set base_price = null, price_confirmed = true,
    short_description = 'Comida do dia: pequeno R$ 25,00 ou grande R$ 29,90. Até 5 acompanhamentos e 1 ou 2 carnes.',
    description = 'Comida do dia em dois tamanhos: pequeno (R$ 25,00) ou grande (R$ 29,90). Nos dois, escolha até 5 acompanhamentos e 1 ou 2 carnes (carne assada, frango assado ou linguiça; na sexta, também lasanha ou panqueca). Só no almoço.'
  where id = v_product;

  -- Lasanha e panqueca: saem dos acompanhamentos e viram opção de carne na sexta (5).
  update public.option_values set deleted_at = now()
  where group_id = g_sides and lower(name) in ('lasanha de carne', 'panqueca de frango') and deleted_at is null;
  if exists (select 1 from public.option_groups where id = g_meat) then
    perform pg_temp.mx2_meat(g_meat, 'Lasanha de carne', 4, '{5}');
    perform pg_temp.mx2_meat(g_meat, 'Panqueca de frango', 5, '{5}');
    update public.option_groups
    set description = 'Escolha 1 ou 2. Na sexta, também lasanha de carne ou panqueca de frango.'
    where id = g_meat;
  end if;
end;
$$;
