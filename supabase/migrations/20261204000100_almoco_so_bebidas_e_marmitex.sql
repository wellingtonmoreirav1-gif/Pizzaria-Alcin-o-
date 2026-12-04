-- =============================================================================
-- Alcinão — No almoço, só bebidas e marmitex (pedido do dono em 04/12/2026) — Issue #44
--   Todos os produtos de comida do cardápio passam a "somente noite". Bebidas
--   continuam em qualquer turno. O marmitex é cadastrado pelo dono como "somente
--   almoço" (Painel → Cardápio → Horário de oferta).
-- * Só altera produto que está em "qualquer turno": um produto já marcado como
--   "somente almoço" (ex.: marmitex cadastrado antes desta migration) não muda.
-- * Lista fechada de categorias do cardápio (inclui as que saíram do site, para o caso
--   de voltarem); categorias criadas depois ficam como a equipe definir no painel.
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

update public.products p
set shift_restriction = 'dinner'
from public.categories c
where c.id = p.category_id
  and c.slug in (
    'pizzas-tradicionais', 'pizzas-especiais', 'pizzas-premium', 'pizzas-doces', 'calzones',
    'lanches-tradicionais', 'lanches-especiais', 'beirute', 'petiscos',
    'pratos-da-casa', 'parmegianas', 'lasanhas', 'massas'
  )
  and p.shift_restriction = 'any'
  and not p.is_demo;
