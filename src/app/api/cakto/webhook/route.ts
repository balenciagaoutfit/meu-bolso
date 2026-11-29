import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { grantAccess } from "@/lib/access";
import { safeTextCompare } from "@/lib/access-key";

const TOLERANCE_SECONDS = 5 * 60;

function isValidSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  secret: string
): boolean {
  if (!timestamp || !signature) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest("hex");

  const received = signature.replace(/^v1=/, "");
  return safeTextCompare(received, expected);
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.CAKTO_WEBHOOK_SECRET;

  // Falha fechada: sem segredo configurado, nada é liberado.
  if (!webhookSecret) {
    console.error("[cakto:webhook] CAKTO_WEBHOOK_SECRET não configurado");
    return NextResponse.json({ error: "Webhook não configurado" }, { status: 401 });
  }

  // A Cakto envia X-Cakto-Timestamp e X-Cakto-Signature em TODA entrega.
  // Sem assinatura válida, a requisição é rejeitada (sem fallback pelo corpo).
  const timestamp = request.headers.get("x-cakto-timestamp");
  const signature = request.headers.get("x-cakto-signature");
  console.info("[cakto:webhook] headers de assinatura presentes", {
    timestamp: Boolean(timestamp),
    signature: Boolean(signature),
  });

  if (!isValidSignature(rawBody, timestamp, signature, webhookSecret)) {
    console.warn("[cakto:webhook] assinatura inválida");
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const data = Array.isArray(payload.data) ? payload.data[0] : payload.data;

    console.log("[cakto:webhook] evento recebido", { event, orderId: data?.id });

    if (event === "purchase_approved" && data?.id) {
      await grantAccess({
        orderId: data.id,
        callback: data.callback ?? null,
        quizProfile: null,
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    // 500 -> a Cakto reenvia; grantAccess é idempotente por order_id.
    console.error("[cakto:webhook] erro ao liberar acesso", {
      message: (error as Error).message,
    });
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
