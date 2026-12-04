-- =============================================================================
-- Alcinão — MARMITEX do almoço (pedido do dono em 04/12/2026) — Issue #44
--   * Produto "Marmitex", R$ 30,00, somente almoço.
--   * "Acompanhamentos do dia": até 5, ao menos 1. Cada acompanhamento tem os dias da
--     semana em que é servido (tabela nova option_value_weekdays): o site mostra só os
--     de hoje (fuso da loja). Dia sem acompanhamento cadastrado = marmitex indisponível.
--   * "Carnes": carne assada, frango assado ou linguiça; 1 ou 2, mesmo preço.
--   * Domingo: lista ainda não enviada pelo dono (fica indisponível até ser cadastrada).
--     Terça: não há almoço.
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

-- ---------------------------------------------------------------- dias por opção
create table if not exists public.option_value_weekdays (
  option_value_id uuid not null references public.option_values (id) on delete cascade,
  -- 0 = domingo … 6 = sábado (mesma convenção de business_hours.weekday).
  weekday smallint not null check (weekday between 0 and 6),
  primary key (option_value_id, weekday)
);
comment on table public.option_value_weekdays is
  'Dias da semana em que a opção é servida (ex.: acompanhamentos do marmitex). Opção sem linhas aqui vale todos os dias.';

alter table public.option_value_weekdays enable row level security;
grant select on public.option_value_weekdays to anon, authenticated;
grant insert, update, delete on public.option_value_weekdays to authenticated;
drop policy if exists option_value_weekdays_public_read on public.option_value_weekdays;
create policy option_value_weekdays_public_read on public.option_value_weekdays
  for select to anon, authenticated using (true);
drop policy if exists option_value_weekdays_manager_write on public.option_value_weekdays;
create policy option_value_weekdays_manager_write on public.option_value_weekdays
  for all to authenticated using (public.is_catalog_manager()) with check (public.is_catalog_manager());

-- ---------------------------------------------------------------- marmitex
create or replace function pg_temp.uid(p_key text)
returns uuid language sql immutable as $$
  select (substr(h, 1, 12) || '4' || substr(h, 14, 3) || '8' || substr(h, 18, 15))::uuid
  from (select md5('alcinao-cardapio:' || p_key) as h) s
$$;

create or replace function pg_temp.mx_group(p_product uuid, p_key text, p_name text, p_description text, p_min integer, p_max integer, p_sort integer)
returns uuid language plpgsql as $$
declare v_id uuid := pg_temp.uid('grupo-produto:' || p_product || ':' || p_key);
begin
  insert into public.option_groups (id, product_id, kind, name, description, min_select, max_select, sort_order, is_active)
  values (v_id, p_product, 'choice', p_name, p_description, p_min, p_max, p_sort, true)
  on conflict (id) do update set name = excluded.name, description = excluded.description, min_select = excluded.min_select,
    max_select = excluded.max_select, sort_order = excluded.sort_order, is_active = true, deleted_at = null;
  return v_id;
end $$;

-- Opção grátis (já incluída no preço) com os dias em que é servida (vazio = todos os dias).
create or replace function pg_temp.mx_option(p_group uuid, p_name text, p_sort integer, p_weekdays smallint[])
returns void language plpgsql as $$
declare v_id uuid := pg_temp.uid('opcao:' || p_group || ':' || lower(p_name));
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
  v_product uuid;
  g_sides uuid;
  g_meat uuid;
begin
  insert into public.categories (id, slug, name, sort_order, description, is_active, show_on_home, section_type)
  values (pg_temp.uid('categoria:marmitex'), 'marmitex', 'Marmitex', 5,
    'Só no almoço. Escolha até 5 acompanhamentos do dia e 1 ou 2 carnes.', true, true, 'products')
  on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order,
    description = excluded.description, is_active = true, deleted_at = null;

  insert into public.products (
    id, category_id, kind, slug, name, short_description, description, base_price, sort_order, price_confirmed,
    serves, shift_restriction, tags, image_url, image_alt, is_active, is_available
  ) values (
    pg_temp.uid('produto:marmitex'), (select id from public.categories where slug = 'marmitex'), 'simple', 'marmitex', 'Marmitex',
    'Comida do dia: escolha até 5 acompanhamentos e 1 ou 2 carnes (carne assada, frango assado ou linguiça).',
    'Comida do dia: escolha até 5 acompanhamentos e 1 ou 2 carnes (carne assada, frango assado ou linguiça). Só no almoço.',
    30.00, 1, true, 'Serve 1 pessoa', 'lunch', '{}', null, null, true, true
  )
  on conflict (slug) do update set
    category_id = excluded.category_id, kind = 'simple', name = excluded.name,
    short_description = excluded.short_description, description = excluded.description,
    base_price = excluded.base_price, sort_order = excluded.sort_order, price_confirmed = true,
    serves = excluded.serves, shift_restriction = 'lunch', is_active = true, deleted_at = null
    -- foto enviada pelo painel não é trocada
  returning id into v_product;

  g_sides := pg_temp.mx_group(v_product, 'acompanhamentos', 'Acompanhamentos do dia', 'Escolha de 1 a 5. Mudam conforme o dia da semana.', 1, 5, 1);
  g_meat := pg_temp.mx_group(v_product, 'carnes', 'Carnes', 'Escolha 1 ou 2.', 1, 2, 2);

  -- Dias: 0 dom · 1 seg · 2 ter · 3 qua · 4 qui · 5 sex · 6 sáb
  perform pg_temp.mx_option(g_sides, 'Feijão carioca', 1, '{1,3,4,5,6}');
  perform pg_temp.mx_option(g_sides, 'Feijão no cuscuz', 2, '{1,3,4,5,6}');
  perform pg_temp.mx_option(g_sides, 'Feijão preto', 3, '{3}');
  perform pg_temp.mx_option(g_sides, 'Baião com queijo', 4, '{1}');
  perform pg_temp.mx_option(g_sides, 'Rubacão', 5, '{6}');
  perform pg_temp.mx_option(g_sides, 'Arroz branco', 6, '{1,3,4,5,6}');
  perform pg_temp.mx_option(g_sides, 'Arroz refogado', 7, '{1,4,5,6}');
  perform pg_temp.mx_option(g_sides, 'Arroz de leite', 8, '{1,3,4,5,6}');
  perform pg_temp.mx_option(g_sides, 'Arroz de bibiro', 9, '{3}');
  perform pg_temp.mx_option(g_sides, 'Macarrão espaguete', 10, '{1,3,4,5,6}');
  perform pg_temp.mx_option(g_sides, 'Macarronada', 11, '{4}');
  perform pg_temp.mx_option(g_sides, 'Macarrão parafuso', 12, '{6}');
  perform pg_temp.mx_option(g_sides, 'Lasanha de carne', 13, '{5}');
  perform pg_temp.mx_option(g_sides, 'Panqueca de frango', 14, '{5}');
  perform pg_temp.mx_option(g_sides, 'Fricassê de frango', 15, '{4}');
  perform pg_temp.mx_option(g_sides, 'Purê de mandioca', 16, '{1}');
  perform pg_temp.mx_option(g_sides, 'Batata doce', 17, '{1,3,5,6}');
  perform pg_temp.mx_option(g_sides, 'Macaxeira cozida', 18, '{1,3,5,6}');
  perform pg_temp.mx_option(g_sides, 'Couve refogada', 19, '{3}');
  perform pg_temp.mx_option(g_sides, 'Farofa de calabresa', 20, '{3}');
  perform pg_temp.mx_option(g_sides, 'Farofa amarela', 21, '{3,6}');
  perform pg_temp.mx_option(g_sides, 'Farofa branca', 22, '{6}');

  perform pg_temp.mx_option(g_meat, 'Carne assada', 1, '{}');
  perform pg_temp.mx_option(g_meat, 'Frango assado', 2, '{}');
  perform pg_temp.mx_option(g_meat, 'Linguiça', 3, '{}');
end;
$$;
