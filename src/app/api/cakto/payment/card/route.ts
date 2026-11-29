import { NextResponse } from "next/server";
import { caktoFetch, getOfferId, uuid } from "@/lib/cakto";
import { buildCustomer, type CustomerInput } from "@/lib/customer";

/** Cria uma cobrança de cartão de crédito com token do SDK da CAKTO. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      cardToken?: string;
      antifraudReference?: string;
      installments?: number;
      customer?: CustomerInput;
      callback?: string;
      affiliateShortId?: string;
    };

    if (!body.cardToken) {
      return NextResponse.json(
        { error: "Token do cartão não recebido. Use o SDK da CAKTO." },
        { status: 400 }
      );
    }

    const payload: Record<string, any> = {
      paymentMethod: "credit_card",
      customer: buildCustomer(body.customer || {}),
      items: [{ offerId: getOfferId() }],
      card: { token: body.cardToken },
      installments: Math.min(Math.max(body.installments || 1, 1), 12),
      antifraud_profiling_attempt_reference:
        body.antifraudReference || `mb_${uuid()}`,
    };

    const affiliate = body.affiliateShortId?.trim();
    payload.metadata = {
      ...(body.callback ? { callback_token: body.callback } : {}),
      ...(affiliate ? { sck: affiliate } : {}),
    };

    // Código de afiliado da URL (comissões das influenciadoras)
    if (affiliate) payload.affiliateShortId = affiliate;

    const result = await caktoFetch<any>("/public_api/payments/", {
      method: "POST",
      body: payload,
      idempotencyKey: uuid(),
    });

    return NextResponse.json({
      orderId: result.id,
      refId: result.refId,
      status: result.status,
      amount: result.amount,
      checkoutUrl: result.checkoutUrl || null,
      paymentMethod: "credit_card",
    });
  } catch (error: any) {
    console.error("Erro ao criar cobrança de cartão:", error);
    return NextResponse.json(
      { error: error?.message || "Falha ao processar cartão" },
      { status: 400 }
    );
  }
}
