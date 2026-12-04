-- =============================================================================
-- Alcinão — CARDÁPIO DEFINITIVO (enviado pelo dono em 03/12/2026) — Issue #40
--
-- Entra:
--   * Pratos executivos (categoria "pratos-da-casa", renomeada), parmegianas,
--     lasanhas novas, massas, porções e petiscos novos, Pastel Aberto, X-Salada,
--     X-Filé de Frango, Beirute novo e bebidas com preço.
-- Continua (decisão do dono): pizzas tradicionais (mesmos preços), calzones,
--   bordas recheadas, lanches e petiscos que já existiam.
-- Sai do site (fica ESCONDIDO, nada é apagado; pedidos antigos continuam com a
--   referência): pizzas especiais, premium e doces, molhos, pratos da casa e
--   lasanhas antigos, "Cerveja" genérica e água mineral.
--
-- * Idempotente: atualiza pelo "slug" e pode ser aplicada mais de uma vez.
-- * Foto já enviada pelo painel nunca é trocada. Produto novo entra SEM foto: o
--   site mostra a arte "Foto em breve" (nunca a foto de outro produto).
-- * Todos os preços abaixo foram informados pelo dono: entram conferidos.
-- =============================================================================

create or replace function pg_temp.uid(p_key text)
returns uuid language sql immutable as $$
  select (substr(h, 1, 12) || '4' || substr(h, 14, 3) || '8' || substr(h, 18, 15))::uuid
  from (select md5('alcinao-cardapio:' || p_key) as h) s
$$;

create or replace function pg_temp.cd_cat(p_slug text, p_name text, p_sort integer, p_description text)
returns void language plpgsql as $$
begin
  insert into public.categories (id, slug, name, sort_order, description, is_active, show_on_home, section_type)
  values (pg_temp.uid('categoria:' || p_slug), p_slug, p_name, p_sort, p_description, true, true, 'products')
  on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order,
    description = excluded.description, is_active = true, deleted_at = null;
end $$;

-- Produto com preço único (sem tamanhos). Tamanhos antigos, se houver, são removidos como o
-- painel faz (deleted_at): o registro continua no banco para os pedidos antigos.
create or replace function pg_temp.cd_item(
  p_category text, p_slug text, p_name text, p_description text, p_price numeric, p_sort integer,
  p_serves text default null, p_tags text[] default '{}'
) returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.products (
    id, category_id, kind, slug, name, short_description, description, base_price, sort_order, price_confirmed,
    serves, tags, image_url, image_alt, is_active, is_available
  ) values (
    pg_temp.uid('produto:' || p_slug), (select id from public.categories where slug = p_category), 'simple', p_slug, p_name,
    left(p_description, 200), p_description, p_price, p_sort, true, p_serves, p_tags, null, null, true, true
  )
  on conflict (slug) do update set
    category_id = excluded.category_id, kind = 'simple', name = excluded.name,
    short_description = excluded.short_description, description = excluded.description,
    base_price = excluded.base_price, sort_order = excluded.sort_order, price_confirmed = true,
    serves = excluded.serves, tags = excluded.tags, is_active = true, deleted_at = null
    -- image_url e image_alt não são tocados: a foto enviada pelo painel continua.
  returning id into v_id;
  update public.product_variants set deleted_at = now() where product_id = v_id and deleted_at is null;
  return v_id;
end $$;

-- Tamanho de bebida (sem código de tamanho). Reaproveita o registro que já existia com o
-- mesmo nome ou um dos nomes antigos (ex.: "1 litro" vira "1 litro (vidro)"), mesmo que
-- tenha sido removido: assim não duplica e os pedidos antigos continuam apontando para ele.
create or replace function pg_temp.cd_drink_size(p_product uuid, p_name text, p_price numeric, p_sort integer, p_old_names text[] default '{}')
returns void language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from public.product_variants
  where product_id = p_product
    and lower(name) = any (array(select lower(n) from unnest(array[p_name] || p_old_names) n))
  order by (lower(name) = lower(p_name)) desc, deleted_at desc nulls first, sort_order
  limit 1;
  if v_id is null then
    insert into public.product_variants (id, product_id, name, price, sort_order, max_flavors, flavor_price_rule, is_active, is_available)
    values (pg_temp.uid('tamanho:' || p_product || ':' || lower(p_name)), p_product, p_name, p_price, p_sort, 1, 'fixed', true, true)
    on conflict (id) do update set name = excluded.name, price = excluded.price, sort_order = excluded.sort_order,
      is_active = true, deleted_at = null;
  else
    update public.product_variants
    set name = p_name, price = p_price, sort_order = p_sort, is_active = true, deleted_at = null
    where id = v_id;
  end if;
end $$;

-- Bebida com tamanhos: remove os tamanhos atuais e, em seguida, cd_drink_size devolve só os
-- informados pelo dono, com o preço dele (600 ml e 2 litros, por exemplo, ficam removidos).
create or replace function pg_temp.cd_drink(p_slug text, p_name text, p_description text, p_sort integer, p_tags text[])
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.products (
    id, category_id, kind, slug, name, short_description, description, base_price, sort_order, price_confirmed,
    tags, image_url, image_alt, is_active, is_available
  ) values (
    pg_temp.uid('produto:' || p_slug), (select id from public.categories where slug = 'bebidas'), 'simple', p_slug, p_name,
    p_description, p_description, null, p_sort, true, p_tags, null, null, true, true
  )
  on conflict (slug) do update set
    category_id = excluded.category_id, name = excluded.name, short_description = excluded.short_description,
    description = excluded.description, base_price = null, sort_order = excluded.sort_order, price_confirmed = true,
    tags = excluded.tags, is_active = true, deleted_at = null
  returning id into v_id;
  update public.product_variants set deleted_at = now() where product_id = v_id and deleted_at is null;
  return v_id;
end $$;

do $$
declare
  v_id uuid;
  -- Acompanhamentos dos cortes na brasa (servem 3 pessoas).
  brasa constant text := 'arroz, farofa, vinagrete, batata frita, espaguete ao molho de tomate e maionese.';
  petisco constant text := 'Acompanha alho confitado, torradas de pão e molho de alho com queijo.';
  alcool constant text := 'Venda proibida para menores de 18 anos.';
begin
  -- ---------------------------------------------------------- 1. pizzas: só as tradicionais
  -- Tradicionais continuam como estão (P 30 · M 45 · G 55 · GG 65 · F 80), com bordas.
  update public.products p set is_active = false
  from public.categories c
  where c.id = p.category_id and c.slug in ('pizzas-especiais', 'pizzas-premium', 'pizzas-doces') and p.is_active;
  update public.categories set is_active = false
  where slug in ('pizzas-especiais', 'pizzas-premium', 'pizzas-doces', 'molhos');

  -- ---------------------------------------------------------- 2. molhos saem do site
  update public.option_groups set is_active = false where shared_key = 'molhos';

  -- ---------------------------------------------------------- 3. pratos executivos
  perform pg_temp.cd_cat('pratos-da-casa', 'Pratos executivos', 100, null);
  update public.products set is_active = false
  where slug in ('picanha-na-chapa', 'file-mignon-na-chapa', 'file-a-parmegiana-de-frango', 'peixe-frito');

  perform pg_temp.cd_item('pratos-da-casa', 'picanha-a-moda-brasileira', 'Picanha à Moda Brasileira',
    'Picanha, arroz, batata frita, farofa e vinagrete.', 49.90, 1, 'Serve 1 pessoa');
  perform pg_temp.cd_item('pratos-da-casa', 'contra-file', 'Contra-Filé',
    'Contra-filé, arroz, batata frita, farofa e vinagrete.', 39.90, 2, 'Serve 1 pessoa');
  perform pg_temp.cd_item('pratos-da-casa', 'file-de-tilapia', 'Filé de Tilápia',
    'Filé de tilápia, arroz, purê de batata e vinagrete.', 39.90, 3, 'Serve 1 pessoa');
  perform pg_temp.cd_item('pratos-da-casa', 'file-de-frango', 'Filé de Frango',
    'Filé de frango, arroz, purê de batata e vinagrete.', 34.90, 4, 'Serve 1 pessoa');
  perform pg_temp.cd_item('pratos-da-casa', 'file-mignon-executivo', 'Filé Mignon Executivo',
    'Filé mignon com espaguete à bolonhesa.', 49.90, 5, 'Serve 1 pessoa');
  perform pg_temp.cd_item('pratos-da-casa', 'file-ao-molho-madeira', 'Filé ao Molho Madeira',
    'Filé ao molho madeira, arroz e purê.', 49.90, 6, 'Serve 1 pessoa');
  perform pg_temp.cd_item('pratos-da-casa', 'file-martin-siqueira', 'Filé Martin Siqueira',
    'Duplo filé mignon com presunto e queijo especial, molho rosé, gratinado no forno, batata frita e regado com bacon.',
    159.90, 7, 'Serve 3 pessoas');
  perform pg_temp.cd_item('pratos-da-casa', 'picanha-na-brasa-1kg', 'Picanha na Brasa 1 kg',
    'Picanha na brasa (1 kg), ' || brasa, 149.90, 8, 'Serve 3 pessoas');
  perform pg_temp.cd_item('pratos-da-casa', 'picanha-na-brasa-1-5kg', 'Picanha na Brasa 1,5 kg',
    'Picanha na brasa (1,5 kg), ' || brasa, 199.90, 9, 'Serve 3 pessoas');
  perform pg_temp.cd_item('pratos-da-casa', 'contra-file-na-brasa-1kg', 'Contra-Filé na Brasa 1 kg',
    'Contra-filé na brasa (1 kg), ' || brasa, 139.90, 10, 'Serve 3 pessoas');
  perform pg_temp.cd_item('pratos-da-casa', 'contra-file-na-brasa-1-5kg', 'Contra-Filé na Brasa 1,5 kg',
    'Contra-filé na brasa (1,5 kg), ' || brasa, 179.90, 11, 'Serve 3 pessoas');

  -- ---------------------------------------------------------- 4. parmegianas
  perform pg_temp.cd_cat('parmegianas', 'Parmegianas', 105, 'As especiais são finalizadas na mesa.');
  perform pg_temp.cd_item('parmegianas', 'parmegiana-de-carne-especial', 'Parmegiana de Carne Especial',
    'Finalizada na mesa. Acompanha farofa, vinagrete e batata frita.', 99.90, 1, 'Serve 3 pessoas');
  perform pg_temp.cd_item('parmegianas', 'parmegiana-de-frango-especial', 'Parmegiana de Frango Especial',
    'Finalizada na mesa. Acompanha farofa, vinagrete e batata frita.', 89.90, 2, 'Serve 3 pessoas');
  perform pg_temp.cd_item('parmegianas', 'parmegiana-de-carne', 'Parmegiana de Carne',
    'Acompanha espaguete e queijo.', 69.90, 3, 'Serve 2 pessoas');
  perform pg_temp.cd_item('parmegianas', 'parmegiana-de-frango', 'Parmegiana de Frango',
    'Acompanha espaguete, molho de tomate e queijo.', 59.90, 4, 'Serve 2 pessoas');

  -- ---------------------------------------------------------- 5. lasanhas (novas no lugar das antigas)
  perform pg_temp.cd_cat('lasanhas', 'Lasanhas', 110, null);
  update public.products set is_active = false where slug in ('lasanha-de-carne', 'lasanha-de-frango', 'lasanha-mista');
  perform pg_temp.cd_item('lasanhas', 'lasanha-a-bolonhesa', 'Lasanha à Bolonhesa',
    'Acompanha arroz branco e batata frita.', 69.90, 1, 'Serve 2 pessoas');
  perform pg_temp.cd_item('lasanhas', 'lasanha-de-presunto-e-queijo', 'Lasanha de Presunto e Queijo',
    'Ao molho branco. Acompanha arroz e batata frita.', 69.90, 2, 'Serve 2 pessoas');
  perform pg_temp.cd_item('lasanhas', 'lasanha-de-frango-e-queijo', 'Lasanha de Frango e Queijo',
    'Ao molho branco. Acompanha arroz e batata frita.', 69.90, 3, 'Serve 2 pessoas');

  -- ---------------------------------------------------------- 6. massas
  perform pg_temp.cd_cat('massas', 'Massas', 115, null);
  perform pg_temp.cd_item('massas', 'espaguete-a-bolonhesa', 'Espaguete à Bolonhesa',
    'Espaguete ao molho à bolonhesa.', 39.90, 1, 'Serve 1 pessoa');
  perform pg_temp.cd_item('massas', 'espaguete-ao-molho-branco', 'Espaguete ao Molho Branco',
    'Espaguete ao molho branco com filé de frango.', 39.90, 2, 'Serve 1 pessoa');

  -- ---------------------------------------------------------- 7. porções e petiscos
  -- Os petiscos que já existiam continuam (decisão do dono), depois dos novos.
  perform pg_temp.cd_cat('petiscos', 'Porções e petiscos', 90, null);
  perform pg_temp.cd_item('petiscos', 'frango-a-passarinho', 'Frango à Passarinho', petisco, 59.90, 1, 'Serve 3 pessoas');
  perform pg_temp.cd_item('petiscos', 'isca-de-frango', 'Isca de Frango', petisco, 59.90, 2, 'Serve 3 pessoas');
  perform pg_temp.cd_item('petiscos', 'isca-de-tilapia', 'Isca de Peixe (Tilápia)', petisco, 59.90, 3, 'Serve 3 pessoas');
  update public.products set sort_order = 10 + sort_order
  where slug in ('batata-frita-400g', 'batata-frita-cheddar-bacon', 'isca-de-frango-crocante', 'calabresa-do-chef') and sort_order < 10;

  -- ---------------------------------------------------------- 8. lanches
  perform pg_temp.cd_item('lanches-tradicionais', 'x-salada', 'X-Salada',
    'Pão brioche, hambúrguer artesanal, queijo, alface, tomate e molho.', 19.90, 6, 'Serve 1 pessoa');
  perform pg_temp.cd_item('lanches-tradicionais', 'x-file-de-frango', 'X-Filé de Frango',
    'Pão brioche, filé de frango grelhado, queijo, alface, tomate e molho.', 19.90, 7, 'Serve 1 pessoa');
  perform pg_temp.cd_item('lanches-especiais', 'pastel-aberto', 'Pastel Aberto',
    'Cupim, bacon, cebolete, queijo máximo, molho de alho e queijo e cream cheese.', 29.90, 4, 'Serve 1 pessoa');
  -- Beirute continua nos lanches (página /lanches), com a receita e o preço novos.
  perform pg_temp.cd_item('beirute', 'beirute', 'Beirute',
    'Pão, 3 carnes, bacon, 2 filés de frango, alface, tomate e 3 ovos. Acompanha batata frita.', 59.90, 1, 'Serve 3 pessoas');

  -- ---------------------------------------------------------- 9. bebidas
  update public.products set is_active = false where slug in ('cerveja', 'agua-mineral-500ml');

  v_id := pg_temp.cd_drink('coca-cola', 'Coca-Cola', 'Lata ou 1 litro (vidro).', 10, '{bebida}');
  perform pg_temp.cd_drink_size(v_id, 'Lata', 6.00, 1);
  perform pg_temp.cd_drink_size(v_id, '1 litro (vidro)', 10.00, 2, '{"1 litro"}');

  v_id := pg_temp.cd_drink('fanta-laranja', 'Fanta Laranja', 'Lata ou 1 litro.', 20, '{bebida}');
  perform pg_temp.cd_drink_size(v_id, 'Lata', 6.00, 1);
  perform pg_temp.cd_drink_size(v_id, '1 litro', 10.00, 2);

  v_id := pg_temp.cd_drink('guarana', 'Guaraná', 'Lata.', 25, '{bebida}');
  perform pg_temp.cd_drink_size(v_id, 'Lata', 6.00, 1);

  v_id := pg_temp.cd_drink('cajuina', 'Cajuína', 'Lata ou 1 litro.', 30, '{bebida}');
  perform pg_temp.cd_drink_size(v_id, 'Lata', 6.00, 1);
  perform pg_temp.cd_drink_size(v_id, '1 litro', 8.00, 2);

  perform pg_temp.cd_item('bebidas', 'h2oh-500ml', 'H2OH! 500 ml', 'Garrafa de 500 ml.', 8.00, 50, null, '{bebida}');
  perform pg_temp.cd_item('bebidas', 'red-bull', 'Red Bull', 'Energético.', 14.00, 55, null, '{bebida}');

  v_id := pg_temp.cd_drink('cachaca', 'Cachaça', 'Lata ou garrafa. ' || alcool, 60, '{bebida,alcoolica}');
  perform pg_temp.cd_drink_size(v_id, 'Lata', 10.00, 1);
  perform pg_temp.cd_drink_size(v_id, 'Garrafa', 15.00, 2);

  perform pg_temp.cd_item('bebidas', 'brahma-long-neck', 'Brahma Long Neck', 'Cerveja. ' || alcool, 5.00, 70, null, '{bebida,alcoolica}');
  perform pg_temp.cd_item('bebidas', 'budweiser', 'Budweiser', 'Cerveja. ' || alcool, 10.00, 71, null, '{bebida,alcoolica}');
  perform pg_temp.cd_item('bebidas', 'heineken', 'Heineken', 'Cerveja. ' || alcool, 10.00, 72, null, '{bebida,alcoolica}');
end;
$$;

-- Texto padrão da página inicial alinhado ao cardápio novo (só troca o texto de
-- instalação; textos editados no painel são mantidos).
update public.business_settings
set hero_subtitle = 'Pizzas, lanches, petiscos, pratos executivos e massas do Alcinão, em São Bento (PB). Monte seu pedido e envie pelo WhatsApp.'
where hero_subtitle = 'Pizzas, lanches, petiscos e pratos da casa do Alcinão, em São Bento (PB). Monte seu pedido e envie pelo WhatsApp.';
