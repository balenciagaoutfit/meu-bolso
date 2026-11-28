import { NextResponse } from "next/server";
import { caktoFetch, getOfferId, uuid } from "@/lib/cakto";
import { buildCustomer, type CustomerInput } from "@/lib/customer";

/** Cria uma cobrança Pix e devolve o QR Code copia-e-cola. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      customer?: CustomerInput;
      callback?: string;
    };

    const idempotencyKey = uuid();

    const payload = {
      paymentMethod: "pix",
      customer: buildCustomer(body.customer || {}),
      items: [{ offerId: getOfferId() }],
      metadata: body.callback
        ? { sck: body.callback }
        : undefined,
      pixExpiresIn: 3600,
    };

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
