-- =============================================================================
-- Alcinão — Fotos do cardápio enviadas pelo dono (03/12/2026) — Issue #40
--   Arquivos em public/images/cardapio/<slug>.webp (4:3).
--   Só preenche produto SEM foto ou com a ilustração provisória (/images/products/…):
--   uma foto enviada pelo painel não é trocada. Exceção pedida pelo dono em 04/12/2026:
--   a Calabresa do Chef troca a foto do painel pela nova (coluna "substituir").
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

update public.products p
set image_url = '/images/cardapio/' || f.slug || '.webp', image_alt = f.alt
from (values
  ('isca-de-frango', 'Travessa de iscas de frango empanadas com alho confitado, torradas de pão e molho de alho com queijo', false),
  ('pastel-aberto', 'Pastel aberto crocante coberto com cupim desfiado, bacon, cebolete e queijo derretido', false),
  ('calabresa-do-chef', 'Calabresa grelhada com cebola, azeitona verde e batata frita, coberta com muçarela gratinada', true),
  ('picanha-a-moda-brasileira', 'Prato de picanha fatiada com arroz branco, batata frita, farofa e vinagrete', false),
  ('contra-file', 'Prato de contra-filé grelhado com arroz branco, batata frita, farofa e vinagrete', false)
) as f (slug, alt, substituir)
where p.slug = f.slug
  and (f.substituir or p.image_url is null or p.image_url like '/images/products/%');
