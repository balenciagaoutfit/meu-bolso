/* ============================================================================
   CAKTO - Helpers server-side (nunca expor client_secret no browser)
   Base URL: https://api.cakto.com.br/public_api/
   ============================================================================ */

export const CAKTO_BASE_URL =
  process.env.CAKTO_API_URL || "https://api.cakto.com.br";

type TokenResponse = {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
};

// Cache simples em memória do token (válido ~10h por padrão)
let cachedToken: { token: string; expiresAt: number } | null = null;

export async function getCaktoToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const clientId = process.env.CAKTO_CLIENT_ID;
  const clientSecret = process.env.CAKTO_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Credenciais CAKTO não configuradas");
  }

  const response = await fetch(`${CAKTO_BASE_URL}/public_api/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Falha ao autenticar CAKTO (${response.status}): ${text}`);
  }

  const data: TokenResponse = await response.json();
  cachedToken = {
    token: data.access_token,
    // renova 60s antes de expirar
    expiresAt: Date.now() + Math.max(data.expires_in - 60, 60) * 1000,
  };

  return data.access_token;
}

export async function caktoFetch<T = any>(
  path: string,
  options: { method?: string; body?: any; idempotencyKey?: string } = {}
): Promise<T> {
  const token = await getCaktoToken();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  if (options.idempotencyKey) {
    headers["X-Idempotency-Key"] = options.idempotencyKey;
  }

  const response = await fetch(`${CAKTO_BASE_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    throw new Error(
      `CAKTO ${response.status}: ${
        typeof data === "string" ? data : JSON.stringify(data)
      }`
    );
  }

  return data as T;
}

export function getOfferId(): string {
  const offerId = process.env.CAKTO_OFFER_ID;
  if (!offerId) {
    throw new Error("CAKTO_OFFER_ID não configurado");
  }
  return offerId;
}

export function uuid(): string {
  return crypto.randomUUID();
}
