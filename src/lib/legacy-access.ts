/* ============================================================================
   Compatibilidade com acessos criados ANTES da Fase 0.
   Lê as tabelas antigas somente no servidor (service_role) e provê
   mb_users + mb_access_keys sem apagar nada do legado.
   ============================================================================ */

import { getAdminClient } from "@/lib/access";
import { hashAccessCode } from "@/lib/access-key";

export async function provisionAccess(code: string, legacyRef: string): Promise<string | null> {
  const admin = getAdminClient();
  const hash = hashAccessCode(code);

  // Usuário interno estável por referência do acesso antigo.
  let { data: user } = await admin
    .from("mb_users")
    .select("id")
    .eq("legacy_ref", legacyRef)
    .maybeSingle();

  if (!user) {
    const inserted = await admin
      .from("mb_users")
      .upsert({ legacy_ref: legacyRef }, { onConflict: "legacy_ref", ignoreDuplicates: true })
      .select("id")
      .maybeSingle();
    user = inserted.data;
  }

  if (!user?.id) return null;

  await admin.from("mb_access_keys").upsert(
    { user_id: user.id, key_hash: hash },
    { onConflict: "key_hash", ignoreDuplicates: true }
  );

  return user.id;
}

/** Procura um código nas tabelas antigas (somente servidor). */
export async function findLegacyCode(code: string): Promise<{ ref: string; code: string } | null> {
  const admin = getAdminClient();

  const payment = await admin
    .from("payment_sessions")
    .select("order_id, password")
    .eq("password", code)
    .maybeSingle();

  if (payment.data?.order_id && payment.data.password) {
    return { ref: payment.data.order_id, code: payment.data.password };
  }

  const profile = await admin
    .from("profiles")
    .select("id, generated_password")
    .eq("generated_password", code)
    .maybeSingle();

  if (profile.data?.id && profile.data.generated_password) {
    return { ref: profile.data.id, code: profile.data.generated_password };
  }

  return null;
}
