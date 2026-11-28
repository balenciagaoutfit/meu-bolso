import { NextResponse } from "next/server";
import { grantAccess } from "@/lib/access";

/** Gera a senha de acesso após pagamento aprovado (idempotente por orderId). */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      orderId?: string;
      callback?: string | null;
      quizProfile?: string | null;
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "orderId é obrigatório" },
        { status: 400 }
      );
    }

    const result = await grantAccess({
      orderId: body.orderId,
      callback: body.callback,
      quizProfile: body.quizProfile,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Erro ao gerar acesso:", error);
    return NextResponse.json(
      { error: error?.message || "Falha ao gerar senha de acesso" },
      { status: 400 }
    );
  }
}
