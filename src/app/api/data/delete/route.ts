import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/access";
import { assertSameOrigin } from "@/lib/http-security";
import { clearSession, getSessionUserId } from "@/lib/session";

/** Preparação LGPD: apaga conta e todos os dados do usuário da sessão. */
export async function DELETE(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  }

  try {
    const admin = getAdminClient();
    for (const table of [
      "mb_transactions",
      "mb_goals",
      "mb_categories",
      "mb_settings",
      "mb_access_keys",
    ]) {
      const { error } = await admin.from(table).delete().eq("user_id", userId);
      if (error) throw error;
    }
    const { error } = await admin.from("mb_users").delete().eq("id", userId);
    if (error) throw error;

    await clearSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[data:delete]", (error as Error).message);
    return NextResponse.json({ error: "Erro ao excluir" }, { status: 500 });
  }
}
