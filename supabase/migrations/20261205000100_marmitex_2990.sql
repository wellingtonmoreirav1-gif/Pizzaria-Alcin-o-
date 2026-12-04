-- =============================================================================
-- Alcinão — Marmitex passa a R$ 29,90 (preço do anúncio do destaque, confirmado pelo
-- dono em 04/12/2026) — Issue #46. Idempotente.
-- =============================================================================

update public.products
set base_price = 29.90, price_confirmed = true
where slug = 'marmitex' and base_price is distinct from 29.90;
