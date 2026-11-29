"use client";

import Link from "next/link";
import { XCircle } from "lucide-react";
import { Mascot } from "@/components/Mascot";

export default function PaymentFailurePage() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-5 py-14">
      <div className="soft-card max-w-md w-full p-8 lg:p-10 text-center">
        <Mascot mood="thinking" size={140} className="mx-auto" />
        <h1 className="display text-3xl sm:text-4xl mb-3">Pagamento não aprovado</h1>
        <p className="text-muted mb-8">
          Não desanime! Tente novamente ou escolha outro método de pagamento.
        </p>
        <Link href="/" className="btn-3d w-full py-4 text-base inline-flex items-center justify-center gap-2">
          <XCircle size={18} /> Tentar novamente
        </Link>
      </div>
    </div>
  );
}
