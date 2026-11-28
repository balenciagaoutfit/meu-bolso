# 💰 Meu Bolso - Controle Financeiro Simples

Plataforma de controle financeiro com pagamento único de R$ 47,90 via CAKTO, autenticação apenas por senha (sem email), e dashboard com gastos, dívidas e metas.

## 🚀 Começando

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

Copie o arquivo de exemplo:

```bash
cp .env.example .env.local
```

Preencha `.env.local` com:
- **Supabase URL e Anon Key** (do dashboard do Supabase)
- **CAKTO Client ID e Client Secret** (da dashboard da CAKTO)
- **NEXT_PUBLIC_APP_URL** (ex: `http://localhost:3000` em desenvolvimento)

### 3. Configurar o Supabase

Execute o arquivo `SUPABASE_SETUP.sql` no SQL Editor do seu projeto Supabase.

Configurações importantes no Supabase Dashboard:

**Authentication > Settings:**
- Desmarque **Enable email confirmations**
- Desmarque **Enable email change confirmations**

Isso permite login apenas com senha, sem verificação de email.

### 4. Rodar em desenvolvimento

```bash
npm run dev
```

Abra `http://localhost:3000`.

### 5. Build para produção

```bash
npm run build
npm start
```

---

## 📱 Fluxo do Usuário

1. **Landing Page**: Lado esquerdo com texto/logo; lado direito com quiz de 3 perguntas + botão "Começar Agora"
2. **Quiz (opcional)**: 3 perguntas, 4 opções cada. Responder todas leva automaticamente ao checkout
3. **Pular quiz**: Clicar em "Começar Agora" vai direto ao checkout
4. **Checkout**: Pagamento de R$ 47,90 via CAKTO
5. **Senha gerada**: Após aprovação, senha de 8 caracteres é exibida e pode ser copiada
6. **Login**: Apenas digitar a senha (sem email)
7. **Dashboard**: Controle de gastos, dívidas e metas
8. **Visitas seguintes**: Senha salva no `localStorage` → login automático

---

## 🔐 Regras de Autenticação (Sem Email)

- ❌ Nenhum campo email em nenhum formulário
- ❌ Sem verificação de email
- ❌ Não cria conta antes do pagamento
- ✅ Login apenas com a senha gerada no pagamento
- ✅ Quiz totalmente opcional
- ✅ Senha salva no navegador (localStorage)

---

## 💳 Integração CAKTO

O fluxo de pagamento usa:
1. OAuth 2.0 Client Credentials para obter `access_token`
2. `POST /v1/payment` para criar a transação
3. Redirecionamento para checkout da CAKTO
4. Verificação de status e geração de senha

Valor fixo: **47,90 BRL**

> ⚠️ No código atual, o pagamento é simulado após chamada à API da CAKTO. Em produção, implemente verificação via webhook ou redirect URL para confirmar o pagamento antes de gerar a senha.

---

## 📁 Estrutura do Projeto

```
src/
  app/
    page.tsx          # Página principal (landing + todas as views)
    layout.tsx        # Layout raiz
    globals.css       # CSS global
  lib/
    supabase.ts       # Cliente Supabase e tipos do banco
.env.local            # Variáveis de ambiente (não versionar)
.env.example          # Exemplo de variáveis de ambiente
SUPABASE_SETUP.sql    # SQL para criar tabelas no Supabase
```

---

## 🛠️ Tecnologias

- [Next.js](https://nextjs.org/) (App Router, TypeScript)
- [Tailwind CSS](https://tailwindcss.com/)
- [Supabase](https://supabase.com/) (Auth + Banco de dados)
- [CAKTO](https://cakto.com/) (Gateway de pagamento)
- [Lucide React](https://lucide.dev/) (Ícones)
