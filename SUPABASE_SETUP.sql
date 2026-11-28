# 🗄️ Supabase - Script SQL para configurar o banco de dados

Execute este SQL no SQL Editor do seu projeto Supabase (https://supabase.com/dashboard).

## 1. Habilitar Auth sem confirmação de email

Vá em: **Authentication > Settings** e defina:
- **Enable email confirmations**: ❌ DESLIGADO (false)
- **Enable email change confirmations**: ❌ DESLIGADO (false)
- **Enable phone confirmations**: ❌ DESLIGADO (false)

---

## 2. Tabela de perfis (usuários)

```sql
create table profiles (
  id uuid references auth.users not null primary key,
  email text,
  password_hash text,
  generated_password text,
  quiz_profile text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table profiles enable row level security;

create policy "Usuários podem ver seu próprio perfil"
  on profiles for select
  using ( auth.uid() = id );

create policy "Usuários podem inserir seu próprio perfil"
  on profiles for insert
  with check ( auth.uid() = id );
```

> Nota: Como não usamos email obrigatório, as inscrições são feitas via service role key no backend (ou diretamente no insert com id gerado).

---

## 3. Tabela de despesas

```sql
create table expenses (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  description text not null,
  value numeric(12,2) not null,
  category text,
  date date default current_date,
  created_at timestamptz default now()
);

alter table expenses enable row level security;

create policy "Usuários podem gerenciar suas despesas"
  on expenses for all
  using ( auth.uid() = user_id );
```

---

## 4. Tabela de dívidas

```sql
create table debts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  name text not null,
  total_value numeric(12,2) not null,
  due_date date not null,
  min_monthly_value numeric(12,2),
  created_at timestamptz default now()
);

alter table debts enable row level security;

create policy "Usuários podem gerenciar suas dívidas"
  on debts for all
  using ( auth.uid() = user_id );
```

---

## 5. Tabela de metas

```sql
create table goals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  title text not null,
  target_value numeric(12,2) not null,
  current_value numeric(12,2) default 0,
  due_date date,
  created_at timestamptz default now()
);

alter table goals enable row level security;

create policy "Usuários podem gerenciar suas metas"
  on goals for all
  using ( auth.uid() = user_id );
```

---

## 5.1 Tabela de sessões de pagamento (senha gerada)

```sql
create table if not exists payment_sessions (
  order_id text primary key,
  callback text,
  password text not null,
  status text default 'paid',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table payment_sessions enable row level security;

-- A API do servidor usa a service_role key, então não precisa de policy pública.
-- Se quiser permitir leitura pelo anon key (ex: página de retorno), descomente:
-- create policy "Ler sessão de pagamento"
--   on payment_sessions for select
--   using ( true );
```

---

## 6. Configuração do Auth

Como não exigimos confirmação de email, certifique-se de que no Supabase Dashboard:

**Authentication > Settings > Auth Options:**
- [ ] Enable email confirmations: **DESMARCADO**
- [ ] Enable email change confirmations: **DESMARCADO**

Isso permite `auth.signInWithPassword` sem email verificado.
