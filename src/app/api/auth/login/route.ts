import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminClient } from "@/lib/access";
import { hashAccessCode, safeTextCompare } from "@/lib/access-key";
import { getClientIp } from "@/lib/http-security";
import { findLegacyCode, provisionAccess } from "@/lib/legacy-access";
import { createSession } from "@/lib/session";
import { loginSchema } from "@/lib/validation";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const GENERIC = "Código inválido";

async function countAttempts(admin: ReturnType<typeof getAdminClient>, ip: string) {
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const [byIp, global] = await Promise.all([
    admin.from("mb_login_attempts").select("id", { count: "exact", head: true })
      .eq("ip", ip).gte("created_at", since),
    admin.from("mb_login_attempts").select("id", { count: "exact", head: true })
      .eq("ip", "global").gte("created_at", since),
  ]);
  return { ip: byIp.count || 0, global: global.count || 0 };
}

async function registerFailure(ip: string, identifier: string) {
  const admin = getAdminClient();
  await admin.from("mb_login_attempts").insert([
    { ip, identifier },
    { ip: "global", identifier: "global" },
  ]);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    const admin = getAdminClient();
    const attempts = await countAttempts(admin, ip);
    if (attempts.ip >= MAX_ATTEMPTS || attempts.global >= 40) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente em 15 minutos." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      await registerFailure(ip, "invalid-format");
      return NextResponse.json({ error: GENERIC }, { status: 401 });
    }
    const code = parsed.data.code;
    const hash = hashAccessCode(code);

    let { data: key } = await admin
      .from("mb_access_keys")
      .select("user_id")
      .eq("key_hash", hash)
      .maybeSingle();

    // Compatibilidade: clientes antigos ainda não migrados.
    if (!key?.user_id) {
      const legacy = await findLegacyCode(code);
      if (legacy && safeTextCompare(legacy.code, code)) {
        const userId = await provisionAccess(legacy.code, legacy.ref);
        if (userId) key = { user_id: userId } as typeof key;
      }
    }

    if (!key?.user_id) {
      await registerFailure(ip, hash.slice(0, 8));
      console.warn("[login] tentativa falha", { ip }); // sem código nem hash completo
      return NextResponse.json({ error: GENERIC }, { status: 401 });
    }

    await createSession(key.user_id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[login] erro interno", { ip, message: (error as Error).message });
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
