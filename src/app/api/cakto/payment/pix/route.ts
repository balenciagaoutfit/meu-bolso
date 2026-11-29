import { NextResponse } from "next/server";
import { caktoFetch, getOfferId, uuid } from "@/lib/cakto";
import { buildCustomer, type CustomerInput } from "@/lib/customer";

/** Cria uma cobrança Pix e devolve o QR Code copia-e-cola. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      customer?: CustomerInput;
      callback?: string;
      affiliateShortId?: string;
    };

    const idempotencyKey = uuid();
    const affiliate = body.affiliateShortId?.trim();

    const payload: Record<string, any> = {
      paymentMethod: "pix",
      customer: buildCustomer(body.customer || {}),
      items: [{ offerId: getOfferId() }],
      metadata: {
        ...(body.callback ? { callback_token: body.callback } : {}),
        ...(affiliate ? { sck: affiliate } : {}),
      },
      pixExpiresIn: 3600,
    };

    // Código de afiliado da URL (comissões das influenciadoras)
    if (affiliate) payload.affiliateShortId = affiliate;

    const result = await caktoFetch<any>("/public_api/payments/", {
      method: "POST",
      body: payload,
      idempotencyKey,
    });

    return NextResponse.json({
      orderId: result.id,
      refId: result.refId,
      status: result.status,
      amount: result.amount,
      qrCode: result.pix?.qrCode || null,
      expirationDate: result.pix?.expirationDate || null,
      checkoutUrl: result.checkoutUrl || null,
      paymentMethod: "pix",
    });
  } catch (error: any) {
    console.error("Erro ao criar cobrança Pix:", error);
    return NextResponse.json(
      { error: error?.message || "Falha ao criar cobrança Pix" },
      { status: 400 }
    );
  }
}
