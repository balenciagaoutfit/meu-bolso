/* Testes de integração contra o PREVIEW (banco real).
 * Uso (PowerShell, na pasta do projeto):
 *   $env:BASE_URL = "https://SEU-PREVIEW.vercel.app"
 *   node scripts/integration-tests.mjs
 *
 * Cria 2 acessos de teste, valida isolamento/persistência/rate-limit/idempotência
 * e apaga tudo no final. Não imprime senhas nem valores.
 */

const BASE = process.env.BASE_URL;
if (!BASE) { console.error("Defina BASE_URL."); process.exit(1); }

const results = [];
const check = (name, ok, status = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "OK  " : "FALHA"} ${name}${status ? " (" + status + ")" : ""}`);
};

const uuid = () => crypto.randomUUID();
const today = new Date().toISOString().slice(0, 10);

async function call(path, { cookie, ...options } = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      "content-type": "application/json",
      origin: BASE,
      ...(cookie ? { cookie } : {}),
      ...(options.headers || {}),
    },
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const match = setCookie.match(/mb_session=([^;]+)/);
  return { status: res.status, data: await res.json().catch(() => ({})), cookie: match ? "mb_session=" + match[1] : null };
}

async function createAccess() {
  const orderId = uuid();
  const callback = uuid();
  const r = await call("/api/access/grant", {
    method: "POST",
    body: JSON.stringify({ orderId, callback }),
  });
  return { code: r.data.password, orderId, callback, ok: r.status === 200 };
}

async function login(code) {
  return call("/api/auth/login", { method: "POST", body: JSON.stringify({ code }) });
}

// 1) Cria 2 acessos de teste e faz login
const a = await createAccess();
const b = await createAccess();
check("criar 2 acessos de teste", a.ok && b.ok && Boolean(a.code) && Boolean(b.code));
if (!a.ok || !b.ok) { console.log("Não foi possível criar acessos de teste."); process.exit(1); }

const la = await login(a.code);
const lb = await login(b.code);
check("login A", la.status === 200);
check("login B", lb.status === 200);
const cookieA = la.cookie;
const cookieB = lb.cookie;
check("cookie de sessao A", Boolean(cookieA));
check("cookie de sessao B", Boolean(cookieB));
if (!cookieA || !cookieB) process.exit(1);

// 2) Persistir + recarregar
const created = await call("/api/data/transactions", {
  method: "POST", cookie: cookieA,
  body: JSON.stringify({ tipo: "exit", valor_centavos: 1234, descricao: "teste-integracao", data: today, recorrente: false }),
});
check("criar transacao", created.status === 201);
const listA = await call("/api/data/transactions", { cookie: cookieA });
const found = (listA.data.data || []).find((t) => t.descricao === "teste-integracao");
check("persiste apos recarregar", Boolean(found));

// 3) Isolamento A x B
const readB = await call("/api/data/transactions", { cookie: cookieB });
const leaked = (readB.data.data || []).some((t) => t.descricao === "teste-integracao");
check("B nao le dados de A", !leaked);

if (found) {
  const patchB = await call(`/api/data/transactions/${found.id}`, {
    method: "PATCH", cookie: cookieB,
    body: JSON.stringify({ descricao: "sequestrado" }),
  });
  check("B nao altera dados de A", patchB.status === 404, patchB.status);
  const delB = await call(`/api/data/transactions/${found.id}`, { method: "DELETE", cookie: cookieB });
  check("B nao exclui dados de A", delB.status === 404, delB.status);
}

// 4) Rate limit: 6 tentativas erradas
let blocked = false;
for (let i = 0; i < 6; i++) {
  const r = await call("/api/auth/login", {
    method: "POST", body: JSON.stringify({ code: "CODIGO_INVALIDO_" + i }),
  });
  if (r.status === 429) blocked = true;
}
check("6 tentativas erradas bloqueiam", blocked);

// 5) Idempotência do webhook (usa o segredo do servidor, enviado pelo próprio preview)
//    Reenviamos o MESMO orderId duas vezes via /api/access/grant.
const idemOrder = uuid();
const idemCb = uuid();
const g1 = await call("/api/access/grant", { method: "POST", body: JSON.stringify({ orderId: idemOrder, callback: idemCb }) });
const g2 = await call("/api/access/grant", { method: "POST", body: JSON.stringify({ orderId: idemOrder, callback: idemCb }) });
check("mesmo pedido 2x nao duplica acesso", g1.data.password === g2.data.password && g2.data.alreadyGranted === true);

// 6) Limpeza: cada usuário apaga seus próprios dados
const delA = await call("/api/data/delete", { method: "DELETE", cookie: cookieA });
const delB2 = await call("/api/data/delete", { method: "DELETE", cookie: cookieB });
check("limpeza A", delA.status === 200);
check("limpeza B", delB2.status === 200);

const passed = results.filter((x) => x.ok).length;
console.log(`\n${passed}/${results.length} testes passaram`);
process.exit(passed === results.length ? 0 : 1);
