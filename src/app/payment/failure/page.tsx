"use client";

import Link from "next/link";
import { XCircle } from "lucide-react";

export default function PaymentFailurePage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center px-6">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 lg:p-10 border border-slate-200 shadow-sm text-center">
        <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center text-red-600 mx-auto mb-6">
          <XCircle size={36} />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">
          Pagamento não aprovado
        </h1>
        <p className="text-sm text-slate-600 mb-8">
          Tente novamente ou escolha outro método de pagamento.
        </p>
        <Link
          href="/"
          className="block w-full py-4 px-6 rounded-lg bg-[#047857] hover:bg-[#065f46] text-white font-bold transition-colors"
        >
          Tentar novamente
        </Link>
      </div>
    </div>
  );
}
