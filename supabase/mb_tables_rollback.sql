-- ============================================================================
-- Reversão da Fase 0 — apaga SOMENTE as tabelas/funções novas.
-- NÃO toca profiles, payment_sessions, expenses, debts, goals nem os dados
-- de pagamento.
-- ============================================================================

drop function if exists public.mb_migrate_legacy(text);

drop table if exists public.mb_meta;
drop table if exists public.mb_settings;
drop table if exists public.mb_goals;
drop table if exists public.mb_transactions;
drop table if exists public.mb_categories;
drop table if exists public.mb_login_attempts;
drop table if exists public.mb_access_keys;
drop table if exists public.mb_users;

-- payment_sessions NÃO é removida: é tabela de pagamento, não desta fase.

-- FIM
