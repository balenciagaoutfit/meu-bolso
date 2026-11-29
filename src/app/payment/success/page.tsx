"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Copy, Loader2 } from "lucide-react";
import { Confetti, Mascot } from "@/components/Mascot";

function PaymentSuccessClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || searchParams.get("callback") || "";
  const orderId = searchParams.get("orderId") || "";

  const [password, setPassword] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "waiting">("loading");

  useEffect(() => {
    const key = token || orderId;
    if (!key) { setStatus("waiting"); return; }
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
      if (attempts > 60 && interval) { clearInterval(interval); setStatus("waiting"); }
    };
    check();
    interval = setInterval(check, 2000);
    return () => clearInterval(interval);
  }, [token, orderId]);

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-5 py-14 relative overflow-hidden">
      {status === "ready" && <Confetti pieces={22} />}
      <div className="soft-card w-full max-w-lg p-7 sm:p-10 text-center relative">
        <Mascot mood="celebrating" size={150} className="mx-auto" />
        <h1 className="display text-3xl sm:text-4xl mt-3">Pagamento aprovado! 🎉</h1>
        <p className="text-muted mt-3 mb-8">Sua senha de acesso foi gerada com sucesso.</p>

        {status === "loading" && (
          <div className="flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="animate-spin text-brand" size={18} /> Confirmando pagamento…
          </div>
        )}
        {status === "waiting" && (
          <div>
            <p className="text-sm text-muted mb-5">Ainda confirmando o pagamento. Isso pode levar alguns segundos.</p>
            <Link href="/" className="text-sm font-bold text-brand hover:underline">Voltar ao início</Link>
          </div>
        )}
        {status === "ready" && password && (
          <>
            <div className="rounded-2xl bg-canvas border-2 border-line p-5 flex items-center justify-between gap-4 mb-3">
              <span className="display text-3xl tracking-widest text-dark">{password}</span>
              <button onClick={() => { navigator.clipboard.writeText(password); localStorage.setItem("meu_bolso_password", password); }} className="text-sm font-bold text-brand hover:underline inline-flex items-center gap-1">
                <Copy size={15} /> Copiar
              </button>
            </div>
            <p className="text-sm text-muted mb-8">Guarde esta senha — ela será seu login.</p>
            <Link href="/?login=1" className="btn-3d w-full py-4 text-base inline-flex items-center justify-center gap-3">
              Criar minha conta <ArrowRight size={19} />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas flex items-center justify-center"><Loader2 className="animate-spin text-brand" size={32} /></div>}>
      <PaymentSuccessClient />
    </Suspense>
  );
}
