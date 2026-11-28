import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/access";

/** Busca a senha gerada pelo token de callback ou pelo orderId. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const admin = getAdminClient();

    const { data } = await admin
      .from("payment_sessions")
      .select("order_id, password, status")
      .or(`callback.eq.${token},order_id.eq.${token}`)
      .maybeSingle();

    if (!data?.password) {
      return NextResponse.json({ found: false }, { status: 200 });
    }

    return NextResponse.json({
      found: true,
      password: data.password,
      orderId: data.order_id,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Falha ao buscar sessão" },
      { status: 400 }
    );
  }
}
