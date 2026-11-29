import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminClient } from "@/lib/access";
import { safeTextCompare } from "@/lib/access-key";
import { getClientIp } from "@/lib/http-security";

const schema = z.object({ password: z.string().min(1).max(200) });
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/** Verifica senha de admin com tempo constante e rate limit persistido. */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const adminPassword = process.env.ADMIN_ACCESS_PASSWORD;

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
      return NextResponse.json({ isAdmin: false, error: "Muitas tentativas" }, { status: 429 });
    }

    const parsed = schema.safeParse(await request.json());
    const valid = Boolean(
      adminPassword && parsed.success && safeTextCompare(parsed.data.password, adminPassword)
    );

    if (!valid) {
      await admin.from("mb_login_attempts").insert({ ip, identifier: "admin" });
      console.warn("[admin] tentativa falha", { ip });
    }

    return NextResponse.json({ isAdmin: valid });
  } catch (error) {
    console.error("[admin] erro", { message: (error as Error).message });
    return NextResponse.json({ isAdmin: false }, { status: 500 });
  }
}
