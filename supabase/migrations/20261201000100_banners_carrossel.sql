-- =============================================================================
-- Alcinão — Banners do carrossel da página inicial (01/12/2026) — Issue #34
--   1. Imagem própria para o celular (opcional; sem ela, usa a do computador).
--   2. Ponto de foco de cada imagem (0–100 %, padrão no centro): o recorte do
--      carrossel nunca estica a foto, só escolhe qual parte aparece.
--   3. Título opcional (banner só com a imagem).
--   4. Onde aparece: 'carrossel' (topo da página inicial) ou 'feed' (feed de 3 fotos
--      no lugar do antigo "Destaque da semana") — Issue #36.
-- Só ADICIONA colunas e afrouxa uma regra: nenhum dado é apagado.
-- Idempotente: pode ser aplicada mais de uma vez.
-- =============================================================================

alter table public.banners add column if not exists mobile_image_url text;
alter table public.banners add column if not exists image_focus_x smallint not null default 50;
alter table public.banners add column if not exists image_focus_y smallint not null default 50;
alter table public.banners add column if not exists mobile_focus_x smallint not null default 50;
alter table public.banners add column if not exists mobile_focus_y smallint not null default 50;
alter table public.banners add column if not exists placement text not null default 'carrossel';

-- Título opcional (o limite de 1 a 80 letras continua valendo quando há título).
alter table public.banners alter column title drop not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'banners_focus_range') then
    alter table public.banners add constraint banners_focus_range check (
      image_focus_x between 0 and 100 and image_focus_y between 0 and 100
      and mobile_focus_x between 0 and 100 and mobile_focus_y between 0 and 100
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'banners_placement_valid') then
    alter table public.banners add constraint banners_placement_valid check (placement in ('carrossel', 'feed'));
  end if;
  -- Banner sem imagem nem título não mostraria nada.
  if not exists (select 1 from pg_constraint where conname = 'banners_has_content') then
    alter table public.banners add constraint banners_has_content check (
      coalesce(image_url, '') <> '' or coalesce(title, '') <> ''
    ) not valid;
  end if;
end
$$;

comment on column public.banners.mobile_image_url is 'Imagem do celular (1080 × 1350). Vazia: usa image_url com recorte.';
comment on column public.banners.image_focus_x is 'Ponto de foco horizontal da imagem do computador, em % (0 = esquerda).';
comment on column public.banners.image_focus_y is 'Ponto de foco vertical da imagem do computador, em % (0 = topo).';
comment on column public.banners.mobile_focus_x is 'Ponto de foco horizontal no celular, em %.';
comment on column public.banners.mobile_focus_y is 'Ponto de foco vertical no celular, em %.';
comment on column public.banners.placement is 'Onde aparece: carrossel (topo da página inicial) ou feed (3 fotos 1080 × 1350).';
