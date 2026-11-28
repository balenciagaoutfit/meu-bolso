import { NextResponse } from "next/server";
import { caktoFetch } from "@/lib/cakto";

/** Consulta o status de um pedido (usado no polling do Pix). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const order = await caktoFetch<any>(`/public_api/orders/${encodeURIComponent(id)}/`);

    return NextResponse.json({
      id: order.id,
      refId: order.refId,
      status: order.status,
      paymentMethod: order.paymentMethod,
      amount: order.amount,
      paidAt: order.paidAt,
      callback: order.callback ?? null,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Falha ao consultar pedido" },
      { status: 400 }
    );
  }
}
