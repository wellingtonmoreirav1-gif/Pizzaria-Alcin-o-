-- =============================================================================
-- Alcinão — Papéis novos da equipe: garçom e cozinha (salão, etapa 1) — Issue #56
--   Fica numa migration só para isso: o Postgres só deixa usar um valor novo de enum
--   depois que ele foi gravado (commit). As permissões vêm na migration seguinte.
-- =============================================================================

alter type public.app_role add value if not exists 'waiter';
alter type public.app_role add value if not exists 'kitchen';
