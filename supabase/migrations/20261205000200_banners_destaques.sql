-- =============================================================================
-- Alcinão — Banner da seção "Destaques" (pedido do dono em 04/12/2026) — Issue #48
--   Novo local de banner: "destaque" = uma imagem larga só (1101 × 353) na seção
--   Destaques da página inicial, inteira no computador e no celular. O topo da página
--   continua sendo o carrossel (1920 × 700 / 1080 × 1350).
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

alter table public.banners drop constraint if exists banners_placement_valid;
alter table public.banners add constraint banners_placement_valid check (placement in ('carrossel', 'feed', 'destaque'));

comment on column public.banners.placement is
  'Onde aparece: carrossel (topo da página inicial), feed (3 fotos 1080 × 1350) ou destaque (1 imagem larga 1101 × 353 na seção Destaques).';
