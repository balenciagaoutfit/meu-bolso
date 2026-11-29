-- ============================================================================
-- Meu Bolso — Fase 0: persistência segura
-- Aplicar no SQL Editor do Supabase (uma vez).
-- Cria APENAS tabelas novas. Não altera profiles/payment_sessions existentes.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. Tabela de sessões de pagamento (pode não existir no projeto ainda)
--    Necessária para idempotência do webhook e compatibilidade com clientes antigos.
-- ----------------------------------------------------------------------------
create table if not exists public.payment_sessions (
  order_id text primary key,
  callback text,
  password text,
  status text default 'paid',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table public.payment_sessions enable row level security;
grant all on public.payment_sessions to service_role;

-- ----------------------------------------------------------------------------
-- 1. Usuários internos (id uuid gerado no servidor; NUNCA a senha)
-- ----------------------------------------------------------------------------
create table if not exists public.mb_users (
  id uuid primary key default gen_random_uuid(),
  legacy_ref text unique, -- referência do acesso antigo (order_id da Cakto)
  created_at timestamptz not null default now()
);
alter table public.mb_users enable row level security;
grant all on public.mb_users to service_role;

-- ----------------------------------------------------------------------------
-- 2. Códigos de acesso (somente HMAC-SHA256, nunca texto puro)
--    key_hash = hex(hmac(codigo, ACCESS_PEPPER, 'sha256'))
-- ----------------------------------------------------------------------------
create table if not exists public.mb_access_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.mb_users(id) on delete cascade,
  key_hash text not null unique check (length(key_hash) = 64),
  created_at timestamptz not null default now()
);
alter table public.mb_access_keys enable row level security;
grant all on public.mb_access_keys to service_role;
create index if not exists mb_access_keys_user_idx on public.mb_access_keys(user_id);

-- ----------------------------------------------------------------------------
-- 3. Tentativas de login (rate limit persistido — serverless )
-- ----------------------------------------------------------------------------
create table if not exists public.mb_login_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  identifier text not null,
  created_at timestamptz not null default now()
);
alter table public.mb_login_attempts enable row level security;
grant all on public.mb_login_attempts to service_role;
create index if not exists mb_login_attempts_lookup on public.mb_login_attempts (ip, created_at);

-- ----------------------------------------------------------------------------
-- 3.1 Metadados internos (controle da migração; sem dados do usuário)
-- ----------------------------------------------------------------------------
create table if not exists public.mb_meta (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table public.mb_meta enable row level security;
grant all on public.mb_meta to service_role;

-- ----------------------------------------------------------------------------
-- 4. Categorias
-- ----------------------------------------------------------------------------
create table if not exists public.mb_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.mb_users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  icone text not null check (char_length(icone) <= 40),
  cor text not null check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
alter table public.mb_categories enable row level security;
grant all on public.mb_categories to service_role;
create index if not exists mb_categories_user_idx on public.mb_categories(user_id);

-- ----------------------------------------------------------------------------
-- 5. Transações (valores em CENTAVOS, integer)
-- ----------------------------------------------------------------------------
create table if not exists public.mb_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.mb_users(id) on delete cascade,
  tipo text not null check (tipo in ('entry','exit')),
  valor_centavos integer not null check (valor_centavos > 0),
  categoria_id uuid references public.mb_categories(id) on delete set null,
  descricao text not null default '' check (char_length(descricao) <= 140),
  data date not null default current_date,
  recorrente boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.mb_transactions enable row level security;
grant all on public.mb_transactions to service_role;
create index if not exists mb_transactions_user_idx on public.mb_transactions(user_id, data desc);

-- ----------------------------------------------------------------------------
-- 6. Metas (centavos)
-- ----------------------------------------------------------------------------
create table if not exists public.mb_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.mb_users(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  valor_alvo_centavos integer not null check (valor_alvo_centavos > 0),
  valor_guardado_centavos integer not null default 0 check (valor_guardado_centavos >= 0),
  prazo date,
  created_at timestamptz not null default now()
);
alter table public.mb_goals enable row level security;
grant all on public.mb_goals to service_role;
create index if not exists mb_goals_user_idx on public.mb_goals(user_id);

-- ----------------------------------------------------------------------------
-- 7. Configurações do usuário
-- ----------------------------------------------------------------------------
create table if not exists public.mb_settings (
  user_id uuid primary key references public.mb_users(id) on delete cascade,
  tutorial_status text not null default 'pending'
    check (tutorial_status in ('pending','done','skipped')),
  updated_at timestamptz not null default now()
);
alter table public.mb_settings enable row level security;
grant all on public.mb_settings to service_role;

-- ============================================================================
-- MIGRAÇÃO DOS CLIENTES EXISTENTES
-- O pepper NÃO é gravado aqui: é passado como parâmetro pela rota do servidor.
-- A função é SECURITY DEFINER para poder ler as tabelas antigas protegidas.
-- ============================================================================
create or replace function public.mb_migrate_legacy(p_pepper text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_user_id uuid;
  v_hash text;
  v_count integer := 0;
begin
  if p_pepper is null or length(p_pepper) < 32 then
    raise exception 'pepper inválido';
  end if;

  -- Usuários antigos que ainda não foram migrados
  for r in
    select distinct coalesce(ps.order_id, pr.id) as ref,
           coalesce(ps.password, pr.generated_password) as code
    from public.payment_sessions ps
    full outer join public.profiles pr
      on pr.generated_password = ps.password
    where coalesce(ps.password, pr.generated_password) is not null
  loop
    insert into public.mb_users(legacy_ref) values (r.ref)
      on conflict (legacy_ref) do nothing;

    select id into v_user_id from public.mb_users where legacy_ref = r.ref;
    v_hash := encode(hmac(convert_to(r.code, 'UTF8'), convert_to(p_pepper, 'UTF8'), 'sha256'), 'hex');

    insert into public.mb_access_keys(user_id, key_hash)
      values (v_user_id, v_hash)
      on conflict (key_hash) do nothing;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.mb_migrate_legacy(text) from public, anon, authenticated;
-- Somente service_role (usada pelo servidor) poderá executar.

-- ============================================================================
-- FIM — todas as tabelas novas ficam com RLS ligado e SEM policies públicas.
-- ============================================================================
