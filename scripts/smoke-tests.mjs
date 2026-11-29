/* Testes rápidos da Fase 0. Uso: npm run dev (outro terminal) e depois: node scripts/smoke-tests.mjs
   Nunca imprime valores de variáveis de ambiente. */

import fs from "node:fs";
import crypto from "node:crypto";
import { SignJWT } from "jose";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const lines = fs.readFileSync(".env.local", "utf8").split(/\r?\n/);
const value = (key) =>
  lines.find((l) => l.startsWith(key + "="))?.split("=").slice(1).join("=").trim() || "";

const results = [];
const check = (name, ok, detail) => results.push({ name, ok, detail });

async function req(path, options = {}) {
  const res = await fetch(BASE + path, options);
  return { status: res.status, text: await res.text(), headers: res.headers };
}

// 1. Sem cookie => 401
let r = await req("/api/data/transactions");
check("sem cookie /api/data => 401", r.status === 401, r.status);

// 2. Sessão válida + CSRF
const secret = process.env.SESSION_SECRET || value("SESSION_SECRET");
const token = await new SignJWT({})
  .setProtectedHeader({ alg: "HS256" })
  .setSubject("11111111-1111-4111-8111-111111111111")
  .setIssuedAt()
  .setExpirationTime("7d")
  .sign(new TextEncoder().encode(secret));
const headers = { "content-type": "application/json", cookie: "mb_session=" + token };
const body = JSON.stringify({ tipo: "exit", valor_centavos: 1000, descricao: "x", data: "2026-11-29" });

r = await req("/api/data/transactions", { method: "POST", headers, body });
check("sem Origin => 403", r.status === 403, r.status);
r = await req("/api/data/transactions", {
  method: "POST", headers: { ...headers, origin: "https://evil.example" }, body,
});
check("Origin errado => 403", r.status === 403, r.status);
r = await req("/api/data/transactions", {
  method: "POST", headers: { ...headers, origin: BASE },
  body: JSON.stringify({ tipo: "errado", valor_centavos: -1, descricao: "x".repeat(300), data: "nao-data" }),
});
check("input invalido => 400", r.status === 400, r.status);

// 3. Webhook
const webhook = process.env.CAKTO_WEBHOOK_SECRET || value("CAKTO_WEBHOOK_SECRET");
const payload = JSON.stringify({ event: "purchase_approved", data: { id: "smoke-test", status: "paid", secret: "invalido" } });
const wh = (h) => req("/api/cakto/webhook", { method: "POST", headers: { "content-type": "application/json", ...h }, body: payload });
r = await wh({});
check("webhook sem assinatura => 401", r.status === 401, r.status);
r = await wh({ "x-cakto-timestamp": String(Math.floor(Date.now() / 1000)), "x-cakto-signature": "v1=invalida" });
check("webhook assinatura invalida => 401", r.status === 401, r.status);
const ts = String(Math.floor(Date.now() / 1000));
const sig = "v1=" + crypto.createHmac("sha256", webhook).update(ts + "." + payload).digest("hex");
r = await wh({ "x-cakto-timestamp": ts, "x-cakto-signature": sig });
check("webhook assinatura valida => aceita (200 ou 500)", r.status === 200 || r.status === 500, r.status);

// 4. Migração desativada
r = await req("/api/auth/migrate", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
check("migrate desativada => 403", r.status === 403, r.status);

// 5. Headers de segurança
r = await req("/");
check("CSP presente", Boolean(r.headers.get("content-security-policy")), "");
check("nosniff", r.headers.get("x-content-type-options") === "nosniff", "");

for (const item of results) console.log(`${item.ok ? "OK  " : "FALHA"} ${item.name} (${item.detail})`);
console.log(`\n${results.filter((x) => x.ok).length}/${results.length} testes passaram`);
process.exit(results.every((x) => x.ok) ? 0 : 1);
