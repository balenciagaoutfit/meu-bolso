import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { grantAccess } from "@/lib/access";

const TOLERANCE_SECONDS = 5 * 60;

function isValidSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  secret: string
): boolean {
  if (!timestamp || !signature) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest("hex");

  const a = Buffer.from(signature.replace(/^v1=/, ""));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.CAKTO_WEBHOOK_SECRET;

  // Validação de origem (quando secret configurado)
  if (webhookSecret) {
    const timestamp = request.headers.get("x-cakto-timestamp");
    const signature = request.headers.get("x-cakto-signature");

    const validByHeader = isValidSignature(
      rawBody,
      timestamp,
      signature,
      webhookSecret
    );

    let validByBody = false;
    try {
      validByBody =
        JSON.parse(rawBody)?.secret === webhookSecret;
    } catch {}

    if (!validByHeader && !validByBody) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const data = Array.isArray(payload.data) ? payload.data[0] : payload.data;

    console.log(`[CAKTO webhook] ${event}`, data?.id || "");

    if (event === "purchase_approved" && data?.id) {
      await grantAccess({
        orderId: data.id,
        callback: data.callback ?? null,
        quizProfile: null,
      });
    }

    // Responde 2xx sempre (evita reenvios desnecessários)
    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error("Erro no webhook CAKTO:", error);
    return NextResponse.json({ received: true });
  }
}
