# 🚀 GUIA DE DEPLOY - Meu Bolso

> **O que você precisa fazer:** Apenas logar nas 4 contas abaixo e copiar/colar os valores que eu indicar.  
> **O que eu já preparei:** Todo o código, banco de dados, variáveis de ambiente e scripts.

---

## ✅ CONTAS QUE VOCÊ PRECISA TER (apenas logar)

| Serviço | Para quê serve | Link |
|---------|---------------|------|
| **GitHub** | Hospedar o código do site | https://github.com |
| **Vercel** | Hospedar o site na internet | https://vercel.com |
| **Supabase** | Banco de dados e login (senha only) | https://supabase.com |
| **CAKTO** | Gateway de pagamento (R$ 47,90) | https://cakto.com |

---

## PASSO 1: Criar repositório no GitHub (2 minutos)

1. Acesse https://github.com e faça login
2. Clique no ícone **+** (topo direito) → **New repository**
3. Nome do repositório: `meu-bolso`
4. Deixe **público** ou **privado** (como preferir)
5. **NÃO** marque "Add a README file" (já temos os arquivos)
6. Clique em **Create repository**
7. Você verá uma tela com comandos. Anote a URL do seu repositório (ex: `https://github.com/seu-usuario/meu-bolso.git`)

---

## PASSO 2: Enviar o código para o GitHub (1 minuto)

Abra o terminal na pasta do projeto e cole estes comandos (um por um):

```bash
git init
git add .
git commit -m "feat: versão inicial Meu Bolso"
git branch -M main
git remote add origin https://github.com/seu-usuario/meu-bolso.git
git push -u origin main
```

> **Substitua** `seu-usuario` pelo seu usuário do GitHub.  
> Se pedir usuário/senha, use seu usuário do GitHub e um **Token de Acesso Pessoal** (não a senha da conta).

---

## PASSO 3: Configurar o Supabase (5 minutos)

1. Acesse https://supabase.com e faça login
2. Clique em **"New Project"**
3. Dê um nome: `meu-bolso`
4. Escolha uma senha para o banco de dados (anote ela)
5. Selecione a região mais próxima (ex: South America - São Paulo)
6. Clique em **Create new project**
7. Aguarde o projeto ser criado (pode demorar ~1 minuto)

### 3.1 Criar as tabelas

No menu lateral do Supabase, clique em **SQL Editor** → **New query**

Cole todo o conteúdo abaixo e clique em **Run**:

```sql
-- ============================================================================
-- Meu Bolso - Tabelas do banco de dados
-- ============================================================================

-- 1. Tabela de perfis (usuários)
create table if not exists profiles (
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

-- 2. Tabela de despesas
create table if not exists expenses (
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

-- 3. Tabela de dívidas
create table if not exists debts (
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

-- 4. Tabela de metas
create table if not exists goals (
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

### 3.2 Desativar confirmação de email (OBRIGATÓRIO)

No menu lateral do Supabase:
1. Vá em **Authentication** → **Settings**
2. Encontre a seção **"Email Auth"**
3. **Desmarque** (desligue):
   - ✅ Enable email confirmations → DEIXE DESLIGADO
   - ✅ Enable email change confirmations → DEIXE DESLIGADO
4. Clique em **Save**

> Isso permite que o usuário faça login apenas com a senha, sem email.

### 3.3 Pegar as chaves do Supabase

No menu lateral do Supabase:
1. Vá em **Project Settings** → **API**
2. Copie esses dois valores (você vai colar na Vercel depois):
   - **Project URL** → ex: `https://abcdefghijklmnop.supabase.co`
   - **anon public** (chave pública) → ex: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

---

## PASSO 4: Configurar a CAKTO (10 minutos)

### 4.1 Criar chave de API

1. Acesse https://app.cakto.com.br e faça login
2. Vá em **Integrações** → **Cakto API** → **Criar Chave de API**
3. Nome: `Meu Bolso`
4. **Escopos obrigatórios:** marque `Leitura`, `Escrita`, `Pagamentos`,
   `Tokenização de Cartão`, `Pedidos` e `Webhooks`
5. Salve e copie:
   - **Client ID**
   - **Client Secret** (aparece só neste momento!)

### 4.2 Criar o produto de R$ 47,90 e pegar o ID da oferta

1. No painel Cakto, vá em **Produtos** → **Criar produto**
2. Nome: `Meu Bolso - Acesso`, Preço: `47,90`
3. Em **Formas de pagamento**, habilite: **Pix**, **Cartão de crédito** e
   **Apple Pay / Google Pay** (carteiras digitais)
4. Salve. O painel cria automaticamente a **oferta**, o checkout e o link
5. Abra o produto → **Ofertas** e copie o **ID da oferta** (ex: `32f9yzc`)
   - Esse ID vai nas variáveis `CAKTO_OFFER_ID` e `NEXT_PUBLIC_CAKTO_OFFER_ID`
   - O link do checkout será `https://pay.cakto.com.br/<id-da-oferta>`

### 4.3 Cadastrar o Webhook

1. Vá em **Integrações** → **Webhooks** → **Criar webhook**
2. URL: `https://SEU-SITE.vercel.app/api/cakto/webhook`
3. Eventos: marque **`purchase_approved`** (e, se quiser, `pix_gerado`)
4. Salve e copie o **Secret** do webhook → variável `CAKTO_WEBHOOK_SECRET`

> 💡 O webhook libera a senha de acesso mesmo se o usuário fechar o navegador
> antes do redirect (importante para Pix pago em outro aparelho).

### 4.4 (Opcional) Redirect pós-pagamento

No produto: **Configurações → Checkout → Redirecionar após o pagamento**:
```
https://SEU-SITE.vercel.app/payment/success?token={{callback}}
```
> O recurso de redirect precisa ser liberado pelo Compliance da Cakto
> (e-mail: compliance@cakto.com.br, assunto: "Post Payment Redirect - Liberar Acesso").
> Sem ele, o site ainda funciona via webhook + polling do Pix.

---

## PASSO 5: Fazer deploy na Vercel (3 minutos)

1. Acesse https://vercel.com e faça login
2. Clique em **"Add New Project"** → **"Import Git Repository"**
3. Selecione o repositório `meu-bolso` do GitHub
4. Clique em **Deploy**
5. Aguarde o build terminar (apenas alguns segundos)

### 5.1 Adicionar variáveis de ambiente (OBRIGATÓRIO)

No painel da Vercel, vá em:
**Settings → Environment Variables**

Adicione cada variável abaixo (clique em **Add New**, preencha, salve):

| Nome da Variável | Tipo | Valor |
|------------------|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Config | Project URL do Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Config | Publishable key (começa com `sb_`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Service role key (Project Settings → API → Secret keys) |
| `NEXT_PUBLIC_APP_URL` | Config | URL do seu site na Vercel |
| `CAKTO_CLIENT_ID` | Config | Client ID da CAKTO |
| `CAKTO_CLIENT_SECRET` | Secret | Client Secret da CAKTO |
| `CAKTO_API_URL` | Config | `https://api.cakto.com.br` |
| `NEXT_PUBLIC_CAKTO_CLIENT_ID` | Config | O mesmo Client ID da CAKTO (usado pelo SDK no navegador) |
| `CAKTO_OFFER_ID` | Secret | ID da oferta do produto de R$ 47,90 |
| `NEXT_PUBLIC_CAKTO_OFFER_ID` | Config | O mesmo ID da oferta (para o botão de carteiras) |
| `CAKTO_WEBHOOK_SECRET` | Secret | Secret gerado no webhook da CAKTO |
| `CAKTO_DEFAULT_EMAIL` | Config | `cliente@meubolso.local` |
| `PAYMENT_AMOUNT_CENTS` | Config | `4790` |
| `PAYMENT_CURRENCY` | Config | `BRL` |

> ⚠️ Marque **Production, Preview e Development** em todas.
> ⚠️ Não coloque aspas nos valores. Apenas cole o texto direto.

6. Após adicionar todas, clique em **Redeploy** no projeto.

---

## PASSO 6: Pronto! Seu site está no ar

Após o deploy, a Vercel vai te mostrar uma URL como:
```
https://meu-bolso.vercel.app
```

Acesse essa URL e teste:
1. Landing page com quiz e botão "Começar Agora"
2. Checkout de pagamento (R$ 47,90)
3. Geração de senha após pagamento
4. Login apenas com senha
5. Dashboard com gastos, dívidas e metas

---

## 📋 RESUMO DO QUE VOCÊ PRECISA COPIAR/COLAR

| De | O quê copiar | Onde colar |
|----|-------------|------------|
| GitHub | URL do repositório | Terminal (git remote add) |
| Supabase | Project URL | Vercel → ENV `NEXT_PUBLIC_SUPABASE_URL` |
| Supabase | Anon public key | Vercel → ENV `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| CAKTO | Client ID | Vercel → ENV `CAKTO_CLIENT_ID` |
| CAKTO | Client Secret | Vercel → ENV `CAKTO_CLIENT_SECRET` |
| Vercel | URL final do site | Vercel → ENV `NEXT_PUBLIC_APP_URL` |

---

## 🔧 Se precisar atualizar o site depois

Sempre que fizer alterações no código:

```bash
git add .
git commit -m "atualização"
git push origin main
```

A Vercel detecta o push e faz o redeploy automaticamente.

---

## ❓ Problemas comuns

- **Build falhou:** Verifique se todas as variáveis de ambiente estão preenchidas na Vercel
- **Login não funciona:** Confirme que desativou a confirmação de email no Supabase
- **Pagamento não processa:** Verifique as credenciais da CAKTO (sandbox vs produção)
- **Erro de CORS:** Adicione sua URL da Vercel nas configurações de CORS do Supabase
