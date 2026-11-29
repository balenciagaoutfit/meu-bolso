import { NextResponse } from "next/server";
import { caktoFetch } from "@/lib/cakto";

/** Parcelamento oferecido pela CAKTO. Nunca quebra o checkout se falhar. */
export async function GET() {
  const fallback = [{ installments: 1, interestPercentage: 0 }];
  try {
    const data = await caktoFetch<any>("/public_api/fees/");
    const list = (data?.creditCardInstallments || [])
      .map((item: any) => ({
        installments: Number(item.installments),
        interestPercentage: Number(item.interestPercentage || 0),
      }))
      .filter((item: any) => Number.isFinite(item.installments) && item.installments > 0)
      .sort((a: any, b: any) => a.installments - b.installments);

    return NextResponse.json({ installments: list.length ? list : fallback });
  } catch {
    return NextResponse.json({ installments: fallback });
  }
}
