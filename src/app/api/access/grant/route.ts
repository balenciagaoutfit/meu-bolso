import { NextResponse } from "next/server";
import { grantAccess } from "@/lib/access";

/** Gera a senha de acesso após pagamento aprovado (idempotente por orderId).
 *  Exige orderId + callback (o token opaco criado no início do pagamento).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      orderId?: string;
      callback?: string | null;
      quizProfile?: string | null;
    };

    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!body.orderId || !uuid.test(body.orderId) || !body.callback || !uuid.test(body.callback)) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    const result = await grantAccess({
      orderId: body.orderId,
      callback: body.callback,
      quizProfile: body.quizProfile ?? null,
    });

    return NextResponse.json(result);
  } catch (error) {
    // Detalhe fica só no servidor.
    console.error("[access:grant]", (error as Error).message);
    return NextResponse.json(
      { error: "Não foi possível liberar o acesso" },
      { status: 500 }
    );
  }
}
