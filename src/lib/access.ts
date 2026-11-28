/* ============================================================================
   Geração de senha de acesso e persistência no Supabase
   Usado por: rota /api/access/grant e webhook da CAKTO
   ============================================================================ */

import { createClient } from "@supabase/supabase-js";

/** Cliente com service_role para gravar mesmo com RLS ligado (somente no servidor). */
export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function generatePassword(): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export type GrantResult = {
  password: string;
  orderId: string;
  alreadyGranted: boolean;
};

/**
 * Cria (ou recupera) a senha de acesso de um pedido pago.
 * Idempotente: usa orderId como chave, então reenvios do webhook não geram nova senha.
 */
export async function grantAccess(params: {
  orderId: string;
  callback?: string | null;
  quizProfile?: string | null;
}): Promise<GrantResult> {
  const admin = getAdminClient();

  // Já foi gerada senha para este pedido?
  const { data: existing } = await admin
    .from("payment_sessions")
    .select("password")
    .eq("order_id", params.orderId)
    .maybeSingle();

  if (existing?.password) {
    return {
      password: existing.password,
      orderId: params.orderId,
      alreadyGranted: true,
    };
  }

  const password = generatePassword();

  // Perfil do usuário (sem email obrigatório)
  await admin.from("profiles").upsert({
    id: params.orderId,
    email: null,
    password_hash: null,
    generated_password: password,
    quiz_profile: params.quizProfile ?? null,
    updated_at: new Date().toISOString(),
  });

  // Sessão de pagamento (link entre pedido, callback e senha)
  await admin.from("payment_sessions").upsert({
    order_id: params.orderId,
    callback: params.callback ?? null,
    password,
    status: "paid",
    updated_at: new Date().toISOString(),
  });

  return {
    password,
    orderId: params.orderId,
    alreadyGranted: false,
  };
}
