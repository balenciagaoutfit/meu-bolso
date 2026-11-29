import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/session";

/** Usado pelo cliente para saber se já existe sessão válida (cookie). */
export async function GET() {
  const userId = await getSessionUserId();
  return NextResponse.json({ authenticated: Boolean(userId) });
}
