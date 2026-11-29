import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminClient } from "@/lib/access";
import { getAccessPepper, safeTextCompare } from "@/lib/access-key";
import { getClientIp } from "@/lib/http-security";

const schema = z.object({ adminPassword: z.string().min(1).max(200) });

/** Executa a migração dos acessos antigos. Exige a senha de admin. */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const configured = process.env.ADMIN_ACCESS_PASSWORD;

  try {
    const parsed = schema.safeParse(await request.json());
    if (!configured || !parsed.success || !safeTextCompare(parsed.data.adminPassword, configured)) {
      console.warn("[migrate] tentativa não autorizada", { ip });
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const admin = getAdminClient();
    const { data, error } = await admin.rpc("mb_migrate_legacy", {
      p_pepper: getAccessPepper(),
    });

    if (error) throw error;
    return NextResponse.json({ migrated: data ?? 0 });
  } catch (error) {
    console.error("[migrate] erro", { message: (error as Error).message });
    return NextResponse.json({ error: "Falha na migração" }, { status: 500 });
  }
}
