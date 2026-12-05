import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type pg from 'pg';
import { as, connect, createUser, resetDatabase } from './helpers';

let client: pg.Client;
const migration = (name: string) => fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations', name), 'utf8');
const MENU_SQL = migration('20261020000200_official_menu.sql');
const REMOVE_DEMO_SQL = migration('20261021000200_remove_demo.sql');
const CARDAPIO_SQL = migration('20261203000100_cardapio_definitivo.sql');
const FOTOS_SQL = migration('20261203000200_fotos_do_cardapio.sql');
const ALMOCO_SQL = migration('20261204000100_almoco_so_bebidas_e_marmitex.sql');
const MARMITEX_SQL = migration('20261204000200_marmitex.sql');
const MARMITEX_TAMANHOS_SQL = migration('20261205000300_marmitex_pequeno_e_carnes.sql');

beforeAll(async () => {
  resetDatabase();
  client = await connect();
});
afterAll(async () => {
  await client.end();
});

/** Cardápio definitivo do dono (03/12/2026, Issue #40): o que o cliente vê, na ordem. */
const EXPECTED: Record<string, string[]> = {
  marmitex: ['Marmitex'],
  'pizzas-tradicionais': ['Pizza Muçarela', 'Pizza Calabresa', 'Pizza Frango', 'Pizza Marguerita', 'Pizza Portuguesa', 'Pizza Bacon'],
  calzones: ['Calzone de Carne de Sol', 'Calzone de Frango', 'Calzone do Chef', 'Calzone de Chocolate', 'Calzone de Chocolate Branco'],
  'lanches-tradicionais': ['Misto Quente', 'X-Burguer', 'X-Frango', 'X-Bacon', 'X-Calabresa', 'X-Salada', 'X-Filé de Frango'],
  'lanches-especiais': ['Cheddar Bacon', 'Duplo Burguer', 'Alcinão — Especial da Casa', 'Pastel Aberto'],
  beirute: ['Beirute'],
  petiscos: [
    'Frango à Passarinho',
    'Isca de Frango',
    'Isca de Peixe (Tilápia)',
    'Batata Frita 400 g',
    'Batata Frita com Cheddar e Bacon',
    'Isca de Frango Crocante',
    'Calabresa do Chef',
  ],
  'pratos-da-casa': [
    'Picanha à Moda Brasileira',
    'Contra-Filé',
    'Filé de Tilápia',
    'Filé de Frango',
    'Filé Mignon Executivo',
    'Filé ao Molho Madeira',
    'Filé Martin Siqueira',
    'Picanha na Brasa 1 kg',
    'Picanha na Brasa 1,5 kg',
    'Contra-Filé na Brasa 1 kg',
    'Contra-Filé na Brasa 1,5 kg',
  ],
  parmegianas: ['Parmegiana de Carne Especial', 'Parmegiana de Frango Especial', 'Parmegiana de Carne', 'Parmegiana de Frango'],
  lasanhas: ['Lasanha à Bolonhesa', 'Lasanha de Presunto e Queijo', 'Lasanha de Frango e Queijo'],
  massas: ['Espaguete à Bolonhesa', 'Espaguete ao Molho Branco'],
  bebidas: ['Coca-Cola', 'Fanta Laranja', 'Guaraná', 'Cajuína', 'H2OH! 500 ml', 'Red Bull', 'Cachaça', 'Brahma Long Neck', 'Budweiser', 'Heineken'],
};

/** Saíram do cardápio: ficam escondidos (não apagados), para os pedidos antigos. */
const HIDDEN = [
  'Pizza Frango com Catupiry',
  'Pizza Camarão com Catupiry',
  'Pizza Chocolate',
  'Picanha na Chapa',
  'Peixe Frito',
  'Lasanha Mista',
  'Cerveja',
  'Água mineral 500 ml',
];

/** Produtos que o cliente vê: produto e categoria ativos. */
async function snapshot() {
  const { rows } = await client.query(`
    select c.slug as category, p.name, p.kind, p.base_price, p.serves, p.price_confirmed, p.is_featured, p.image_url,
      coalesce(json_agg(json_build_object('code', v.size_code, 'name', v.name, 'price', v.price) order by v.sort_order)
        filter (where v.id is not null), '[]') as sizes
    from public.products p join public.categories c on c.id = p.category_id
    left join public.product_variants v on v.product_id = p.id and v.deleted_at is null and v.is_active
    where not p.is_demo and p.deleted_at is null and p.is_active and c.is_active
    group by c.slug, c.sort_order, p.id order by c.sort_order, p.sort_order`);
  return rows as {
    category: string;
    name: string;
    kind: string;
    base_price: string | null;
    serves: string | null;
    price_confirmed: boolean;
    is_featured: boolean;
    image_url: string | null;
    sizes: { code: string; name: string; price: number }[];
  }[];
}

describe('cardápio definitivo', () => {
  it('mostra exatamente as categorias e produtos do cardápio, sem duplicatas', async () => {
    const rows = await snapshot();
    for (const [category, names] of Object.entries(EXPECTED)) {
      expect(
        rows.filter((r) => r.category === category).map((r) => r.name),
        category,
      ).toEqual(names);
    }
    expect(rows).toHaveLength(61);
    expect(rows.every((r) => r.price_confirmed)).toBe(true);
    const cats = await client.query(
      `select slug, section_type from public.categories where is_active and slug not in ('pizzas', 'almoco', 'churrasco', 'combos') order by sort_order`,
    );
    expect(cats.rows.map((c) => c.slug)).toEqual([
      'marmitex',
      'pizzas-tradicionais',
      'calzones',
      'bordas-recheadas',
      'lanches-tradicionais',
      'lanches-especiais',
      'beirute',
      'petiscos',
      'pratos-da-casa',
      'parmegianas',
      'lasanhas',
      'massas',
      'bebidas',
    ]);
    expect(cats.rows.filter((c) => c.section_type === 'options').map((c) => c.slug)).toEqual(['bordas-recheadas']);
    const names = await client.query(`select slug, name from public.categories where slug in ('pratos-da-casa', 'petiscos') order by slug`);
    expect(names.rows).toEqual([
      { slug: 'petiscos', name: 'Porções e petiscos' },
      { slug: 'pratos-da-casa', name: 'Pratos executivos' },
    ]);
    // Itens que saíram continuam no banco (pedidos antigos), só escondidos.
    const hidden = await client.query(`select name, is_active, deleted_at from public.products where name = any($1)`, [HIDDEN]);
    expect(hidden.rows).toHaveLength(HIDDEN.length);
    expect(hidden.rows.every((r) => !r.is_active && r.deleted_at === null)).toBe(true);
    const off = await client.query(
      `select slug from public.categories where not is_active and slug like 'pizzas-%' or slug = 'molhos' and not is_active order by sort_order`,
    );
    expect(off.rows.map((r) => r.slug)).toEqual(['pizzas-especiais', 'pizzas-premium', 'pizzas-doces', 'molhos']);
  });

  it('pizzas: só as tradicionais, 5 tamanhos com os preços de sempre', async () => {
    const rows = await snapshot();
    const pizzas = rows.filter((r) => r.category.startsWith('pizzas-'));
    expect(pizzas.map((p) => p.category)).toEqual(Array(6).fill('pizzas-tradicionais'));
    for (const p of pizzas) {
      expect(p.kind).toBe('pizza');
      expect(p.sizes.map((s) => s.code)).toEqual(['P', 'M', 'G', 'GG', 'F']);
      expect(p.sizes.map((s) => s.name)).toEqual(['Pequena (P)', 'Média (M)', 'Grande (G)', 'Gigante (GG)', 'Família (F)']);
      expect(
        p.sizes.map((s) => Number(s.price)),
        p.name,
      ).toEqual([30, 45, 55, 65, 80]);
      expect(p.price_confirmed, p.name).toBe(true);
    }
  });

  it('preços e porções informados pelo dono', async () => {
    const rows = await snapshot();
    const price = (name: string) => Number(rows.find((r) => r.name === name)?.base_price);
    const serves = (name: string) => rows.find((r) => r.name === name)?.serves;
    // Lanches que já existiam não mudam; os novos entram com o preço do dono.
    expect([price('Misto Quente'), price('X-Burguer'), price('X-Frango'), price('X-Bacon'), price('X-Calabresa')]).toEqual([7, 15, 17, 19, 19]);
    expect([price('X-Salada'), price('X-Filé de Frango'), price('Pastel Aberto')]).toEqual([19.9, 19.9, 29.9]);
    expect(price('Beirute')).toBe(59.9);
    expect(serves('Beirute')).toBe('Serve 3 pessoas');
    expect(rows.find((r) => r.name === 'Beirute')?.kind).toBe('simple');
    const pratos = rows.filter((r) => r.category === 'pratos-da-casa');
    expect(pratos.map((p) => Number(p.base_price))).toEqual([49.9, 39.9, 39.9, 34.9, 49.9, 49.9, 159.9, 149.9, 199.9, 139.9, 179.9]);
    expect(pratos.map((p) => p.serves)).toEqual([...Array(6).fill('Serve 1 pessoa'), ...Array(5).fill('Serve 3 pessoas')]);
    expect(rows.filter((r) => r.category === 'parmegianas').map((p) => [Number(p.base_price), p.serves])).toEqual([
      [99.9, 'Serve 3 pessoas'],
      [89.9, 'Serve 3 pessoas'],
      [69.9, 'Serve 2 pessoas'],
      [59.9, 'Serve 2 pessoas'],
    ]);
    // Lasanhas e massas: preço único (as lasanhas antigas tinham P, M e G).
    expect(rows.filter((r) => r.category === 'lasanhas').map((p) => [Number(p.base_price), p.serves, p.sizes.length])).toEqual(
      Array(3).fill([69.9, 'Serve 2 pessoas', 0]),
    );
    expect(rows.filter((r) => r.category === 'massas').map((p) => Number(p.base_price))).toEqual([39.9, 39.9]);
    expect([price('Frango à Passarinho'), price('Isca de Frango'), price('Isca de Peixe (Tilápia)')]).toEqual([59.9, 59.9, 59.9]);
    expect([price('Batata Frita 400 g'), price('Batata Frita com Cheddar e Bacon'), price('Isca de Frango Crocante'), price('Calabresa do Chef')]).toEqual([
      17, 22, 30.9, 30.9,
    ]);
    expect(rows.find((r) => r.name === 'Alcinão — Especial da Casa')?.is_featured).toBe(true);
    // Produto novo sem foto enviada mostra "Foto em breve" (nunca a foto de outro produto).
    expect(rows.filter((r) => r.image_url === null).map((r) => r.name)).toContain('Lasanha à Bolonhesa');
    // Fotos enviadas pelo dono (public/images/cardapio); o resto segue com a ilustração provisória.
    const photo = (name: string) => rows.find((r) => r.name === name)?.image_url;
    expect(photo('Picanha à Moda Brasileira')).toBe('/images/cardapio/picanha-a-moda-brasileira.webp');
    expect(photo('Calabresa do Chef')).toBe('/images/cardapio/calabresa-do-chef.webp');
    // Parmegianas: a mesma foto para carne e frango (pedido do dono).
    expect(photo('Parmegiana de Frango Especial')).toBe('/images/cardapio/parmegiana-especial.webp');
    expect(photo('Parmegiana de Carne Especial')).toBe('/images/cardapio/parmegiana-especial.webp');
    expect(photo('Parmegiana de Frango')).toBe('/images/cardapio/parmegiana.webp');
    expect(photo('Contra-Filé na Brasa 1,5 kg')).toBe('/images/cardapio/contra-file-na-brasa-1-5kg.webp');
    expect(
      rows
        .filter((r) => r.image_url !== null)
        .every((r) => /^\/images\/products\/[a-z0-9-]+\.svg$|^\/images\/cardapio\/[a-z0-9-]+\.webp$/.test(r.image_url ?? '')),
    ).toBe(true);
  });

  it('bordas: tabela por tamanho ligada às pizzas; molhos saem do site', async () => {
    const { rows } = await client.query(`
      select v.name, array_agg(sp.price order by array_position(array['P','M','G','GG','F'], sp.size_code))::text as prices
      from public.option_groups g join public.option_values v on v.group_id = g.id
      join public.option_value_size_prices sp on sp.option_value_id = v.id
      where g.shared_key = 'bordas-recheadas' group by v.name, v.sort_order order by v.sort_order`);
    expect(rows).toEqual([
      { name: 'Requeijão', prices: '{4.00,6.00,8.00,8.00,10.00}' },
      { name: 'Catupiry Original', prices: '{8.00,10.00,16.00,18.00,20.00}' },
      { name: 'Cream Cheese', prices: '{8.00,10.00,16.00,18.00,20.00}' },
      { name: 'Quatro Queijos', prices: '{8.00,10.00,16.00,18.00,20.00}' },
      { name: 'Cheddar', prices: '{4.00,6.00,8.00,8.00,10.00}' },
    ]);
    const links = await client.query(`
      select count(*)::int as n from public.product_shared_groups l join public.option_groups g on g.id = l.group_id
      join public.products p on p.id = l.product_id where g.shared_key = 'bordas-recheadas' and p.kind = 'pizza' and not p.is_demo`);
    expect(links.rows[0].n).toBe(20);
    const molhosOff = await client.query(`select is_active from public.option_groups where shared_key = 'molhos'`);
    expect(molhosOff.rows).toEqual([{ is_active: false }]);
    const molhos = await client.query(
      `select v.name, v.price::text as price, v.price_confirmed from public.option_values v join public.option_groups g on g.id = v.group_id where g.shared_key = 'molhos' order by v.sort_order`,
    );
    expect(molhos.rows).toEqual([
      { name: 'Maionese verde', price: '0.00', price_confirmed: true },
      { name: 'Maionese de alho', price: '0.00', price_confirmed: true },
      { name: 'Maionese de bacon', price: '0.00', price_confirmed: true },
      { name: 'Maionese de calabresa', price: '0.00', price_confirmed: true },
    ]);
  });

  it('bebidas: só os tamanhos informados, com preço; reaplicar não duplica', async () => {
    const drinks = async () =>
      (
        await client.query(`
        select p.slug, p.price_confirmed, p.base_price::text as base_price,
          coalesce(json_agg(v.name || ' ' || v.price order by v.sort_order) filter (where v.id is not null), '[]') as sizes
        from public.products p join public.categories c on c.id = p.category_id
        left join public.product_variants v on v.product_id = p.id and v.deleted_at is null and v.is_active
        where c.slug = 'bebidas' and not p.is_demo and p.is_active group by p.id order by p.sort_order`)
      ).rows;
    const expected = [
      { slug: 'coca-cola', price_confirmed: true, base_price: null, sizes: ['Lata 6.00', '1 litro (vidro) 10.00'] },
      { slug: 'fanta-laranja', price_confirmed: true, base_price: null, sizes: ['Lata 6.00', '1 litro 10.00'] },
      { slug: 'guarana', price_confirmed: true, base_price: null, sizes: ['Lata 6.00'] },
      { slug: 'cajuina', price_confirmed: true, base_price: null, sizes: ['Lata 6.00', '1 litro 8.00'] },
      { slug: 'h2oh-500ml', price_confirmed: true, base_price: '8.00', sizes: [] },
      { slug: 'red-bull', price_confirmed: true, base_price: '14.00', sizes: [] },
      { slug: 'cachaca', price_confirmed: true, base_price: null, sizes: ['Lata 10.00', 'Garrafa 15.00'] },
      { slug: 'brahma-long-neck', price_confirmed: true, base_price: '5.00', sizes: [] },
      { slug: 'budweiser', price_confirmed: true, base_price: '10.00', sizes: [] },
      { slug: 'heineken', price_confirmed: true, base_price: '10.00', sizes: [] },
    ];
    expect(await drinks()).toEqual(expected);
    // O "1 litro" antigo da Coca-Cola virou "1 litro (vidro)" (mesmo registro); 600 ml e 2 litros
    // ficam removidos como o painel faz, sem sumir do banco (pedidos antigos).
    const coca = async () =>
      (
        await client.query(
          `select v.id, v.name, v.deleted_at is null as visible from public.product_variants v join public.products p on p.id = v.product_id where p.slug = 'coca-cola' order by v.deleted_at nulls first, v.sort_order`,
        )
      ).rows;
    const before = await coca();
    expect(before.map(({ name, visible }) => ({ name, visible }))).toEqual([
      { name: 'Lata', visible: true },
      { name: '1 litro (vidro)', visible: true },
      { name: '600 ml', visible: false },
      { name: '2 litros', visible: false },
    ]);
    const alcohol = await client.query(`select slug from public.products where 'alcoolica' = any (tags) and is_active order by sort_order`);
    expect(alcohol.rows.map((r) => r.slug)).toEqual(['cachaca', 'brahma-long-neck', 'budweiser', 'heineken']);
    await client.query(CARDAPIO_SQL);
    expect(await drinks()).toEqual(expected);
    expect((await coca()).map((r) => r.id)).toEqual(before.map((r) => r.id));
  });

  it('no almoço só bebidas e marmitex: comida fica "somente noite"; produto de almoço não muda', async () => {
    const shifts = async () =>
      (
        await client.query(`
        select c.slug = 'bebidas' as bebida, p.shift_restriction as turno, count(*)::int as n
        from public.products p join public.categories c on c.id = p.category_id
        where p.is_active and c.is_active and not p.is_demo and p.deleted_at is null
        group by 1, 2 order by 1, 2`)
      ).rows;
    expect(await shifts()).toEqual([
      { bebida: false, turno: 'lunch', n: 1 },
      { bebida: false, turno: 'dinner', n: 50 },
      { bebida: true, turno: 'any', n: 10 },
    ]);
    // Marmitex cadastrado pelo painel como "somente almoço": reaplicar não muda.
    await client.query(`update public.products set shift_restriction = 'lunch' where slug = 'misto-quente'`);
    await client.query(ALMOCO_SQL);
    const [misto] = (await client.query(`select shift_restriction from public.products where slug = 'misto-quente'`)).rows;
    expect(misto.shift_restriction).toBe('lunch');
    await client.query(`update public.products set shift_restriction = 'dinner' where slug = 'misto-quente'`);
  });

  it('marmitex: pequeno R$ 25,00 e grande R$ 29,90 só no almoço, acompanhamentos por dia (até 5) e 1 ou 2 carnes; visitante lê os dias', async () => {
    const [m] = (await client.query(`select base_price, shift_restriction, price_confirmed from public.products where slug = 'marmitex'`)).rows;
    expect(m).toEqual({ base_price: null, shift_restriction: 'lunch', price_confirmed: true });
    const sizes = (
      await client.query(
        `select v.name, v.price::text as price from public.product_variants v join public.products p on p.id = v.product_id
         where p.slug = 'marmitex' and v.deleted_at is null and v.is_active order by v.sort_order`,
      )
    ).rows;
    expect(sizes).toEqual([
      { name: 'Pequeno', price: '25.00' },
      { name: 'Grande', price: '29.90' },
    ]);
    const groups = (
      await client.query(`
        select g.name, g.min_select, g.max_select, count(v.id)::int as n
        from public.option_groups g join public.products p on p.id = g.product_id
        left join public.option_values v on v.group_id = g.id and v.deleted_at is null
        where p.slug = 'marmitex' group by g.id order by g.sort_order`)
    ).rows;
    expect(groups).toEqual([
      { name: 'Acompanhamentos do dia', min_select: 1, max_select: 5, n: 20 },
      { name: 'Carnes', min_select: 1, max_select: 2, n: 5 },
    ]);
    // Lasanha e panqueca: na sexta, só como carne (Issue #54).
    const sexta = (
      await client.query(
        `select g.name as grupo, v.name from public.option_values v join public.option_groups g on g.id = v.group_id
         join public.products p on p.id = g.product_id join public.option_value_weekdays w on w.option_value_id = v.id
         where p.slug = 'marmitex' and w.weekday = 5 and v.deleted_at is null and v.name in ('Lasanha de carne', 'Panqueca de frango')
         order by v.name`,
      )
    ).rows;
    expect(sexta).toEqual([
      { grupo: 'Carnes', name: 'Lasanha de carne' },
      { grupo: 'Carnes', name: 'Panqueca de frango' },
    ]);
    const day = async (weekday: number) =>
      (
        await as(client, { role: 'anon' }, (c) =>
          c.query(
            `select v.name from public.option_values v join public.option_groups g on g.id = v.group_id join public.products p on p.id = g.product_id
             join public.option_value_weekdays w on w.option_value_id = v.id
             where p.slug = 'marmitex' and w.weekday = $1 order by v.sort_order`,
            [weekday],
          ),
        )
      ).rows.map((r) => r.name);
    expect(await day(4)).toEqual([
      'Feijão carioca',
      'Feijão no cuscuz',
      'Arroz branco',
      'Arroz refogado',
      'Arroz de leite',
      'Macarrão espaguete',
      'Macarronada',
      'Fricassê de frango',
    ]);
    expect(await day(0)).toEqual([]);
    expect(await day(2)).toEqual([]);
    expect(await day(3)).toHaveLength(12);
    expect(await day(6)).toHaveLength(12);
    const carnes = await client.query(
      `select count(*)::int as n from public.option_value_weekdays w join public.option_values v on v.id = w.option_value_id where v.name in ('Carne assada', 'Frango assado', 'Linguiça')`,
    );
    expect(carnes.rows[0].n).toBe(0);
    // Visitante não altera os dias (a regra de segurança não deixa apagar nada).
    const tried = await as(client, { role: 'anon' }, (c) => c.query(`delete from public.option_value_weekdays`));
    expect(tried.rowCount).toBe(0);
    // Reaplicar (na ordem das migrations) não duplica nem traz a lasanha de volta aos acompanhamentos.
    await client.query(MARMITEX_SQL);
    await client.query(MARMITEX_TAMANHOS_SQL);
    expect((await client.query(`select count(*)::int as n from public.option_value_weekdays`)).rows[0].n).toBe(54);
    const again = (
      await client.query(
        `select g.name, count(v.id)::int as n from public.option_groups g join public.products p on p.id = g.product_id
         left join public.option_values v on v.group_id = g.id and v.deleted_at is null
         where p.slug = 'marmitex' group by g.id order by g.sort_order`,
      )
    ).rows.map((r) => r.n);
    expect(again).toEqual([20, 5]);
    expect(
      (
        await client.query(
          `select count(*)::int as n from public.product_variants v join public.products p on p.id = v.product_id where p.slug = 'marmitex' and v.deleted_at is null`,
        )
      ).rows[0].n,
    ).toBe(2);
  });

  it('limpeza dos dados de exemplo remove só os produtos de demonstração', async () => {
    const before = await client.query(`select count(*)::int as n from public.products where not is_demo`);
    expect((await client.query(`select count(*)::int as n from public.products where is_demo`)).rows[0].n).toBeGreaterThan(0);
    await client.query(REMOVE_DEMO_SQL);
    await client.query(REMOVE_DEMO_SQL); // idempotente
    expect((await client.query(`select count(*)::int as n from public.products where is_demo and deleted_at is null`)).rows[0].n).toBe(0);
    expect((await client.query(`select count(*)::int as n from public.products where not is_demo`)).rows[0].n).toBe(before.rows[0].n);
    const cats = await client.query(`select slug, is_active from public.categories where slug in ('bebidas', 'pizzas', 'combos') order by slug`);
    expect(cats.rows).toEqual([
      { slug: 'bebidas', is_active: true },
      { slug: 'combos', is_active: false },
      { slug: 'pizzas', is_active: false },
    ]);
  });

  it('reaplicar o cardápio não duplica e não troca foto já enviada', async () => {
    await client.query(
      `update public.products set image_url = 'https://exemplo.supabase.co/storage/v1/object/public/catalog/products/x.webp' where slug in ('x-bacon', 'picanha-a-moda-brasileira', 'calabresa-do-chef')`,
    );
    // Reaplicar toda a sequência do cardápio termina no mesmo cardápio definitivo.
    await client.query(MENU_SQL);
    await client.query(CARDAPIO_SQL);
    await client.query(CARDAPIO_SQL);
    await client.query(FOTOS_SQL);
    const rows = await snapshot();
    expect(rows).toHaveLength(61);
    for (const [category, names] of Object.entries(EXPECTED)) {
      expect(
        rows.filter((r) => r.category === category).map((r) => r.name),
        category,
      ).toEqual(names);
    }
    expect(rows.find((r) => r.name === 'X-Bacon')?.image_url).toContain('catalog/products/x.webp');
    expect(rows.find((r) => r.name === 'Picanha à Moda Brasileira')?.image_url).toContain('catalog/products/x.webp');
    // Pedido do dono: a foto nova da Calabresa do Chef substitui a enviada pelo painel.
    expect(rows.find((r) => r.name === 'Calabresa do Chef')?.image_url).toBe('/images/cardapio/calabresa-do-chef.webp');
    expect(Number(rows.find((r) => r.name === 'Picanha à Moda Brasileira')?.base_price)).toBe(49.9);
    const dup = await client.query(
      `select count(*)::int as n from (select product_id, size_code from public.product_variants where deleted_at is null and size_code is not null group by 1, 2 having count(*) > 1) d`,
    );
    expect(dup.rows[0].n).toBe(0);
    const dupNames = await client.query(
      `select count(*)::int as n from (select product_id, lower(name) from public.product_variants where deleted_at is null group by 1, 2 having count(*) > 1) d`,
    );
    expect(dupNames.rows[0].n).toBe(0);
    const values = await client.query(
      `select count(*)::int as n from public.option_values v join public.option_groups g on g.id = v.group_id where g.shared_key in ('bordas-recheadas', 'molhos')`,
    );
    expect(values.rows[0].n).toBe(9);
  });

  it('visitante lê grupos compartilhados mas não altera; só gerente/admin altera preços', async () => {
    const read = await as(client, { role: 'anon' }, (c) => c.query(`select count(*)::int as n from public.option_value_size_prices`));
    expect(read.rows[0].n).toBe(25);
    await expect(as(client, { role: 'anon' }, (c) => c.query(`update public.option_value_size_prices set price = 0`))).rejects.toThrow(/permission denied/);
    const attendant = await createUser(client, 'atendente-menu@teste.local', 'attendant');
    const res = await as(client, { role: 'authenticated', userId: attendant }, (c) =>
      c.query(`update public.products set base_price = 1 where slug = 'beirute' returning id`),
    );
    expect(res.rowCount).toBe(0);
    const manager = await createUser(client, 'gerente-menu@teste.local', 'manager');
    await as(client, { role: 'authenticated', userId: manager }, (c) =>
      c.query(`update public.products set price_confirmed = false where slug = 'pizza-pepperoni'`),
    );
    const { rows } = await client.query(
      `select actor_role from public.audit_logs where table_name = 'products' and new_data->>'slug' = 'pizza-pepperoni' order by id desc limit 1`,
    );
    expect(rows[0].actor_role).toBe('manager');
    await expect(
      client.query(`
        with own as (
          insert into public.option_groups (product_id, kind, name) select id, 'extra', 'Grupo próprio' from public.products where slug = 'x-frango' returning id
        )
        insert into public.product_shared_groups (product_id, group_id) select p.id, own.id from public.products p, own where p.slug = 'beirute'`),
    ).rejects.toThrow(/group_not_shared/);
  });

  it('quem confirmou e quando é gravado pelo banco, sem aceitar valores enviados pelo navegador', async () => {
    const manager = await createUser(client, 'gerente-precos@teste.local', 'manager');
    const other = await createUser(client, 'outro-precos@teste.local', 'manager');
    await client.query(`update public.products set price_confirmed = false where slug = 'pizza-costela'`);
    await as(client, { role: 'authenticated', userId: manager }, (c) =>
      c.query(`update public.products set price_confirmed = true, price_confirmed_at = '2000-01-01', price_confirmed_by = $1 where slug = 'pizza-costela'`, [
        other,
      ]),
    );
    const confirmed = await client.query(
      `select price_confirmed_by, price_confirmed_at > now() - interval '1 minute' as recent from public.products where slug = 'pizza-costela'`,
    );
    expect(confirmed.rows[0]).toEqual({ price_confirmed_by: manager, recent: true });
    // Editar outro campo não troca o registro da conferência.
    await as(client, { role: 'authenticated', userId: other }, (c) =>
      c.query(`update public.products set price_confirmed_by = $1, sort_order = 99 where slug = 'pizza-costela'`, [other]),
    );
    expect((await client.query(`select price_confirmed_by from public.products where slug = 'pizza-costela'`)).rows[0].price_confirmed_by).toBe(manager);
    // Voltar para "em conferência" limpa o registro; o molho só é liberado com conferência explícita.
    await as(client, { role: 'authenticated', userId: manager }, (c) =>
      c.query(`update public.products set price_confirmed = false where slug = 'pizza-costela'`),
    );
    expect((await client.query(`select price_confirmed_at, price_confirmed_by from public.products where slug = 'pizza-costela'`)).rows[0]).toEqual({
      price_confirmed_at: null,
      price_confirmed_by: null,
    });
    await client.query(`update public.option_values set price_confirmed = false where name = 'Maionese verde'`);
    await as(client, { role: 'authenticated', userId: manager }, (c) =>
      c.query(`update public.option_values set price = 0, price_confirmed = true where name = 'Maionese verde'`),
    );
    const sauce = await client.query(`select price_confirmed_by from public.option_values where name = 'Maionese verde'`);
    expect(sauce.rows[0].price_confirmed_by).toBe(manager);
  });
});

describe('banner da seção Destaques (Issue #48)', () => {
  it('aceita o local "destaque" e recusa locais desconhecidos', async () => {
    const { rows } = await client.query<{ placement: string }>(
      `insert into public.banners (image_url, image_alt, cta_href, placement)
       values ('/images/banners/destaque-marmitex.webp', 'Marmitex por R$ 29,90', '/produto/marmitex', 'destaque')
       returning placement`,
    );
    expect(rows[0]?.placement).toBe('destaque');
    await expect(client.query(`insert into public.banners (image_url, placement) values ('/x.webp', 'rodape')`)).rejects.toThrow(/banners_placement_valid/);
    await client.query(`delete from public.banners where placement = 'destaque'`);
  });
});
