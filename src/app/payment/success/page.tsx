"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Copy, Loader2 } from "lucide-react";

function PaymentSuccessClient() {
  const searchParams = useSearchParams();
  const token =
    searchParams.get("token") || searchParams.get("callback") || "";
  const orderId = searchParams.get("orderId") || "";

  const [password, setPassword] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "waiting">(
    "loading"
  );

  useEffect(() => {
    const key = token || orderId;
    if (!key) {
      setStatus("waiting");
      return;
    }

    let attempts = 0;
    let interval: ReturnType<typeof setInterval>;

    const check = async () => {
      try {
        const res = await fetch(`/api/access/session/${encodeURIComponent(key)}`);
        const data = await res.json();
        if (data.found && data.password) {
          setPassword(data.password);
          setStatus("ready");
          if (interval) clearInterval(interval);
          return;
        }
      } catch {}

      attempts++;
      if (attempts > 60 && interval) {
        clearInterval(interval);
        setStatus("waiting");
      }
    };

    check();
    interval = setInterval(check, 2000);
    return () => clearInterval(interval);
  }, [token, orderId]);

  return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center px-6">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 lg:p-10 border border-slate-200 shadow-sm text-center">
        <div className="w-16 h-16 rounded-full bg-[#d1f2e4] flex items-center justify-center text-[#047857] mx-auto mb-6">
          <CheckCircle2 size={36} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900 mb-2">
          Pagamento confirmado ✅
        </h1>
        <p className="text-sm text-slate-600 mb-8">
          Sua senha de acesso foi gerada com sucesso.
        </p>

        {status === "loading" && (
          <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 size={18} className="animate-spin" />
            Confirmando pagamento…
          </div>
        )}

        {status === "waiting" && (
          <div>
            <p className="text-sm text-slate-500 mb-4">
              Ainda estamos confirmando o pagamento. Isso pode levar alguns
              segundos.
            </p>
            <Link
              href="/"
              className="text-sm text-[#047857] font-medium hover:underline"
            >
              Voltar ao início
            </Link>
          </div>
        )}

        {status === "ready" && password && (
          <>
            <div className="mb-6">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
                Sua senha de login
              </p>
              <div className="flex items-center justify-between px-4 py-4 rounded-lg bg-[#f0fdfa] border border-[#a7f3d0]">
                <span className="text-2xl font-bold text-[#047857] tracking-wider">
                  {password}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(password);
                    localStorage.setItem("meu_bolso_password", password);
                  }}
                  className="text-[#047857] text-sm font-medium hover:underline flex items-center gap-1"
                >
                  <Copy size={16} /> Copiar
                </button>
              </div>
            </div>
            <Link
              href="/?login=1"
              className="block w-full py-4 px-6 rounded-lg bg-[#047857] hover:bg-[#065f46] text-white font-bold transition-colors"
            >
              Entrar na Minha Conta
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
          <Loader2 className="animate-spin text-[#047857]" size={32} />
        </div>
      }
    >
      <PaymentSuccessClient />
    </Suspense>
  );
}
