-- =============================================================================
-- Alcinão — Fotos do cardápio enviadas pelo dono (03 a 05/12/2026) — Issue #40
--   Arquivos em public/images/cardapio/<arquivo>.webp (4:3).
--   Só preenche produto SEM foto ou com a ilustração provisória (/images/products/…):
--   uma foto enviada pelo painel não é trocada. Exceção pedida pelo dono em 04/12/2026:
--   a Calabresa do Chef troca a foto do painel pela nova (coluna "substituir").
--   Parmegianas: a mesma foto vale para carne e frango (pedido do dono).
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

update public.products p
set image_url = '/images/cardapio/' || f.arquivo || '.webp', image_alt = f.alt
from (values
  ('isca-de-frango', 'isca-de-frango', 'Travessa de iscas de frango empanadas com alho confitado, torradas de pão e molho de alho com queijo', false),
  ('pastel-aberto', 'pastel-aberto', 'Pastel aberto crocante coberto com cupim desfiado, bacon, cebolete e queijo derretido', false),
  ('calabresa-do-chef', 'calabresa-do-chef', 'Calabresa grelhada com cebola, azeitona verde e batata frita, coberta com muçarela gratinada', true),
  ('picanha-a-moda-brasileira', 'picanha-a-moda-brasileira', 'Prato de picanha fatiada com arroz branco, batata frita, farofa e vinagrete', false),
  ('contra-file', 'contra-file', 'Prato de contra-filé grelhado com arroz branco, batata frita, farofa e vinagrete', false),
  ('file-de-tilapia', 'file-de-tilapia', 'Prato de filé de tilápia grelhado com arroz branco, purê de batata e vinagrete', false),
  ('file-de-frango', 'file-de-frango', 'Prato de filé de frango grelhado com arroz branco, purê de batata e vinagrete', false),
  ('file-mignon-executivo', 'file-mignon-executivo', 'Prato de filé mignon grelhado com espaguete à bolonhesa', false),
  ('file-ao-molho-madeira', 'file-ao-molho-madeira', 'Prato de filé ao molho madeira com champignon, arroz branco e purê de batata', false),
  ('file-martin-siqueira', 'file-martin-siqueira', 'Travessa de filé mignon gratinado com queijo e molho, coberto com batata frita e bacon', false),
  ('picanha-na-brasa-1kg', 'picanha-na-brasa-1kg', 'Tábua de picanha na brasa fatiada com arroz, batata frita, espaguete, farofa, vinagrete e maionese', false),
  ('picanha-na-brasa-1-5kg', 'picanha-na-brasa-1-5kg', 'Tábua farta de picanha na brasa fatiada com arroz, batata frita, espaguete, farofa, vinagrete e maionese', false),
  ('contra-file-na-brasa-1kg', 'contra-file-na-brasa-1kg', 'Tábua de contra-filé na brasa fatiado com arroz, batata frita, espaguete, farofa, vinagrete e maionese', false),
  ('contra-file-na-brasa-1-5kg', 'contra-file-na-brasa-1-5kg', 'Tábua farta de contra-filé na brasa fatiado com arroz, batata frita, espaguete, farofa, vinagrete e maionese', false),
  ('parmegiana-de-carne-especial', 'parmegiana-especial', 'Travessa de parmegiana gratinada com molho de tomate, acompanhada de farofa, vinagrete e batata frita', false),
  ('parmegiana-de-frango-especial', 'parmegiana-especial', 'Travessa de parmegiana gratinada com molho de tomate, acompanhada de farofa, vinagrete e batata frita', false),
  ('parmegiana-de-carne', 'parmegiana', 'Travessa de parmegiana gratinada com molho de tomate e espaguete', false),
  ('parmegiana-de-frango', 'parmegiana', 'Travessa de parmegiana gratinada com molho de tomate e espaguete', false),
  ('espaguete-a-bolonhesa', 'espaguete-a-bolonhesa', 'Prato de espaguete à bolonhesa com molho de carne moída', false),
  ('espaguete-ao-molho-branco', 'espaguete-ao-molho-branco', 'Prato de espaguete ao molho branco com pedaços de filé de frango grelhado', false),
  ('isca-de-tilapia', 'isca-de-tilapia', 'Travessa de iscas de tilápia empanadas com alho, torradas de pão e molho de alho com queijo', false),
  ('guarana', 'guarana', 'Lata de Guaraná Antarctica 350 ml gelada', false),
  ('red-bull', 'red-bull', 'Lata de Red Bull Energy Drink', false),
  ('budweiser', 'budweiser', 'Garrafas de cerveja Budweiser geladas no gelo', false),
  ('heineken', 'heineken', 'Garrafa de cerveja Heineken gelada no gelo', false),
  ('brahma-long-neck', 'brahma-long-neck', 'Garrafa long neck de cerveja Brahma Chopp gelada', false)
) as f (slug, arquivo, alt, substituir)
where p.slug = f.slug
  and (f.substituir or p.image_url is null or p.image_url like '/images/products/%');
