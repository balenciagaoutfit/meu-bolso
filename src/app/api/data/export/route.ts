import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/access";
import { getSessionUserId } from "@/lib/session";

/** Preparação LGPD: exporta todos os dados do usuário da sessão em CSV. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const admin = getAdminClient();
    const [tx, goals, cats, settings] = await Promise.all([
      admin.from("mb_transactions").select("*").eq("user_id", userId),
      admin.from("mb_goals").select("*").eq("user_id", userId),
      admin.from("mb_categories").select("*").eq("user_id", userId),
      admin.from("mb_settings").select("*").eq("user_id", userId).maybeSingle(),
    ]);

    const lines: string[] = [];
    const add = (row: Record<string, unknown>) =>
      lines.push(Object.values(row).map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));

    add({ tipo: "transacao" });
    (tx.data || []).forEach(add);
    add({ tipo: "meta" });
    (goals.data || []).forEach(add);
    add({ tipo: "categoria" });
    (cats.data || []).forEach(add);
    if (settings.data) add(settings.data as Record<string, unknown>);

    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="meubolso-dados.csv"',
      },
    });
  } catch (error) {
    console.error("[data:export]", (error as Error).message);
    return NextResponse.json({ error: "Erro ao exportar" }, { status: 500 });
  }
}
