import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminClient } from "@/lib/access";
import { safeTextCompare } from "@/lib/access-key";
import { getClientIp } from "@/lib/http-security";
import { createSession } from "@/lib/session";

const schema = z.object({ password: z.string().min(1).max(200) });
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/** Login de admin com cookie de sessão (sem localStorage). */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const configured = process.env.ADMIN_ACCESS_PASSWORD;

  try {
    const admin = getAdminClient();
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { count } = await admin
      .from("mb_login_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip", ip)
      .eq("identifier", "admin")
      .gte("created_at", since);

    if ((count || 0) >= MAX_ATTEMPTS) {
      return NextResponse.json({ error: "Muitas tentativas" }, { status: 429 });
    }

    const parsed = schema.safeParse(await request.json());
    const valid = Boolean(
      configured && parsed.success && safeTextCompare(parsed.data.password, configured)
    );

    if (!valid) {
      await admin.from("mb_login_attempts").insert({ ip, identifier: "admin" });
      return NextResponse.json({ error: "Código inválido" }, { status: 401 });
    }

    // Usuário interno do admin (criado na primeira vez).
    let { data: user } = await admin
      .from("mb_users")
      .select("id")
      .eq("legacy_ref", "admin")
      .maybeSingle();
    if (!user) {
      const inserted = await admin
        .from("mb_users")
        .upsert({ legacy_ref: "admin" }, { onConflict: "legacy_ref", ignoreDuplicates: true })
        .select("id")
        .maybeSingle();
      user = inserted.data;
    }
    if (!user?.id) throw new Error("Falha ao criar usuário admin");

    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin-login]", (error as Error).message);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
