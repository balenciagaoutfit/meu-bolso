/* ============================================================================
   Geração de acesso e liberação após pagamento aprovado (somente servidor).
   - id interno uuid em mb_users
   - código HMAC em mb_access_keys (nunca texto puro nas tabelas novas)
   - payment_sessions mantido para idempotência/compatibilidade
   ============================================================================ */

import { createClient } from "@supabase/supabase-js";
import { generateAccessCode } from "@/lib/access-key";
import { provisionAccess } from "@/lib/legacy-access";

/** Cliente com service_role (somente servidor). NUNCA usar no browser. */
export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurado");

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export type GrantResult = {
  password: string;
  orderId: string;
  alreadyGranted: boolean;
};

/** Cria (ou recupera) o acesso de um pedido pago. Idempotente por order_id. */
export async function grantAccess(params: {
  orderId: string;
  callback?: string | null;
  quizProfile?: string | null;
}): Promise<GrantResult> {
  const admin = getAdminClient();

  const { data: existing, error: lookupError } = await admin
    .from("payment_sessions")
    .select("password")
    .eq("order_id", params.orderId)
    .maybeSingle();

  if (lookupError) throw lookupError;

  if (existing?.password) {
    return {
      password: existing.password,
      orderId: params.orderId,
      alreadyGranted: true,
    };
  }

  const password = generateAccessCode();

  // Novo modelo: usuário interno + HMAC do código (sem texto puro).
  const userId = await provisionAccess(password, params.orderId);
  if (!userId) throw new Error("Falha ao criar usuário interno");

  // Legado: mantido até a validação do novo fluxo (ver entrega).
  const { error: sessionError } = await admin.from("payment_sessions").upsert({
    order_id: params.orderId,
    callback: params.callback ?? null,
    password,
    status: "paid",
    updated_at: new Date().toISOString(),
  });
  if (sessionError) throw sessionError;

  return {
    password,
    orderId: params.orderId,
    alreadyGranted: false,
  };
}
