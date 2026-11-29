import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminClient } from "@/lib/access";
import { getAccessPepper, safeTextCompare } from "@/lib/access-key";
import { getClientIp } from "@/lib/http-security";

const bodySchema = z.object({ adminPassword: z.string().min(1).max(200) });
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/**
 * Migração única dos acessos antigos.
 * - senha de admin no header Authorization: Bearer <senha> (ou no body, nunca na URL)
 * - rate limit persistido
 * - desativada por padrão: exige MIGRATION_ENABLED=true OU execução ainda não feita
 * - após sucesso, grava mb_meta.migration_done e não pode rodar de novo
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const configured = process.env.ADMIN_ACCESS_PASSWORD;

  try {
    const admin = getAdminClient();

    // 1) Rate limit persistido (não em memória — Vercel é serverless).
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { count } = await admin
      .from("mb_login_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip", ip)
      .eq("identifier", "migrate")
      .gte("created_at", since);

    if ((count || 0) >= MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente em 15 minutos." },
        { status: 429 }
      );
    }

    // 2) Habilitação explícita por variável de ambiente.
    if (process.env.MIGRATION_ENABLED !== "true") {
      return NextResponse.json({ error: "Migração desativada" }, { status: 403 });
    }

    const { data: done } = await admin
      .from("mb_meta")
      .select("value")
      .eq("key", "migration_done")
      .maybeSingle();

    if (done) {
      console.warn("[migrate] tentativa após conclusão", { ip });
      return NextResponse.json({ error: "Migração já executada" }, { status: 403 });
    }

    // 3) Credencial: header Authorization (preferido) ou body. Nunca na URL.
    const auth = request.headers.get("authorization");
    let provided = "";
    let raw: unknown = {};
    if (auth?.toLowerCase().startsWith("bearer ")) {
      provided = auth.slice(7).trim();
    } else {
      try {
        raw = await request.json();
      } catch {
        raw = {};
      }
      const parsed = bodySchema.safeParse(raw);
      if (parsed.success) provided = parsed.data.adminPassword;
    }

    const valid = Boolean(
      configured && provided && safeTextCompare(provided, configured)
    );

    if (!valid) {
      await admin.from("mb_login_attempts").insert({ ip, identifier: "migrate" });
      console.warn("[migrate] tentativa não autorizada", { ip });
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    // 4) Executa a migração e desativa a rota.
    const { data, error } = await admin.rpc("mb_migrate_legacy", {
      p_pepper: getAccessPepper(),
    });
    if (error) throw error;

    const { error: metaError } = await admin.from("mb_meta").upsert({
      key: "migration_done",
      value: new Date().toISOString(),
    });
    if (metaError) throw metaError;

    return NextResponse.json({ migrated: data ?? 0, disabled: true });
  } catch (error) {
    console.error("[migrate] erro", { message: (error as Error).message });
    return NextResponse.json({ error: "Falha na migração" }, { status: 500 });
  }
}
