"use client";

import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  DollarSign,
  BarChart3,
  CreditCard,
  LogOut,
  Plus,
  Target,
  TrendingUp,
  PieChart,
  Lock,
  ShieldCheck,
  Wallet,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Confetti, Mascot } from "@/components/Mascot";

/* ============================================================================
   CONFIG
   ============================================================================ */

const PAYMENT_VALUE_BRL = 47.90;
const QUIZ_TOTAL_QUESTIONS = 3;

const QUIZ_QUESTIONS = [
  {
    id: 1,
    question: "Qual é a sua maior dificuldade financeira hoje?",
    options: [
      { id: "A", text: "Gasto mais do que ganho" },
      { id: "B", text: "Não consigo economizar" },
      { id: "C", text: "Tenho muitas dívidas" },
      { id: "D", text: "Não sei para onde o dinheiro vai" },
    ],
  },
  {
    id: 2,
    question: "Qual é o seu nível de conhecimento sobre finanças?",
    options: [
      { id: "A", text: "Básico — estou começando agora" },
      { id: "B", text: "Intermediário — já sei o básico" },
      { id: "C", text: "Avançado — entendo bem do assunto" },
      { id: "D", text: "Nenhum — nunca estudei sobre isso" },
    ],
  },
  {
    id: 3,
    question: "Qual é o seu principal objetivo?",
    options: [
      { id: "A", text: "Sair das dívidas" },
      { id: "B", text: "Criar uma reserva de emergência" },
      { id: "C", text: "Economizar para um sonho" },
      { id: "D", text: "Ter controle total do meu dinheiro" },
    ],
  },
];

const PROFILE_RESULTS: Record<string, { title: string; lines: string[] }> = {
  A: {
    title: "Seu perfil: gasta mais do que ganha",
    lines: [
      "Você vai enxergar para onde vai cada real e onde dá para cortar sem abrir mão do que importa.",
      "Com os relatórios do Meu Bolso, você descobre os lugares que mais drenam o seu mês.",
      "Em poucos minutos por dia, você passa a decidir antes de gastar — não depois.",
    ],
  },
  B: {
    title: "Seu perfil: não consegue economizar",
    lines: [
      "Você vai criar metas pequenas e alcançáveis, com progresso visível a cada depósito.",
      "A reserva deixa de ser um sonho distante e vira um hábito automático.",
      "Cada conquista é comemorada — porque constância também merece reconhecimento.",
    ],
  },
  C: {
    title: "Seu perfil: dívidas no seu caminho",
    lines: [
      "Você vai listar cada dívida, prazo e valor mínimo em um só lugar, sem planilha.",
      "Com o resumo mensal, fica claro quanto falta para ficar livre delas.",
      "Registrar cada pagamento dá aquele empurrão de quem está indo em frente.",
    ],
  },
  D: {
    title: "Seu perfil: dinheiro sem direção",
    lines: [
      "Você vai entender de onde vem e para onde vai o seu dinheiro em poucos cliques.",
      "Categorias e gráficos transformam gastos soltos em decisões conscientes.",
      "O controle do mês inteiro passa a caber na palma da sua mão.",
    ],
  },
};

const FAQ = [
  {
    q: "Preciso pagar mensalidade?",
    a: "Não. É um pagamento único de R$ 47,90 para ter acesso ao Meu Bolso. Sem assinatura e sem cobranças surpresa.",
  },
  {
    q: "Funciona no celular?",
    a: "Sim. O Meu Bolso foi pensado para o celular primeiro: você registra um gasto em segundos, de onde estiver.",
  },
  {
    q: "Meus dados ficam seguros?",
    a: "Ficam. Seu acesso é individual e protegido por uma senha gerada no pagamento. Nada é compartilhado com outros usuários.",
  },
  {
    q: "Tem garantia?",
    a: "Tem. Você tem 7 dias para testar. Se não fizer sentido para você, basta solicitar o reembolso.",
  },
];

const TESTIMONIALS = [
  { name: "Marina R.", text: "Em uma semana eu já sabia para onde ia o meu dinheiro. Nunca tinha visto isso tão claro." },
  { name: "Diego S.", text: "O quiz me mostrou o meu perfil e aí tudo fez sentido. As metas finalmente saíram do papel." },
  { name: "Priscila M.", text: "Simples de usar no celular. Registro o gasto no mesmo instante, sem esquecer nada." },
];

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

type Installment = { installments: number; interestPercentage: number };

/* ============================================================================
   PÁGINA PRINCIPAL
   ============================================================================ */

export default function Home() {
  const [view, setView] = useState<
    "landing" | "quiz" | "result" | "checkout" | "password" | "login" | "dashboard"
  >("landing");
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [quizProfile, setQuizProfile] = useState<string | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [savedPassword, setSavedPassword] = useState<string | null>(null);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "card">("pix");
  const [pixData, setPixData] = useState<{
    orderId: string;
    qrCode: string;
    expirationDate: string | null;
  } | null>(null);
  const [customerInfo, setCustomerInfo] = useState({
    name: "",
    email: "",
    docNumber: "",
    phone: "",
  });
  const [sdkReady, setSdkReady] = useState(false);
  const [installments, setInstallments] = useState(1);
  const [installmentOptions, setInstallmentOptions] = useState<Installment[]>([
    { installments: 1, interestPercentage: 0 },
  ]);
  const [affiliateRef, setAffiliateRef] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = localStorage.getItem("meu_bolso_password");

    // Afiliado/referência vem na URL e acompanha até o pagamento.
    const ref =
      params.get("sck") ||
      params.get("ref") ||
      params.get("affiliate") ||
      params.get("utm_source") ||
      "";
    if (ref) setAffiliateRef(ref);

    if (saved && params.get("login") !== "1") {
      setSavedPassword(saved);
      setView("dashboard");
      loadDashboardData();
    } else if (params.get("login") === "1") {
      setView("login");
    }

    // SDK da CAKTO (tokenização + antifraude)
    const scriptId = "cakto-sdk-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://cakto-sdk.pages.dev/cakto-sdk.min.js";
      script.async = true;
      script.onload = () => setSdkReady(true);
      document.head.appendChild(script);
    } else {
      setSdkReady(true);
    }

    // Parcelamento oferecido pela CAKTO (com fallback seguro)
    fetch("/api/cakto/installments")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.installments?.length) setInstallmentOptions(data.installments);
      })
      .catch(() => {});
  }, []);

  const handleQuizAnswer = (answerId: string) => {
    const newAnswers = { ...quizAnswers, [currentQuestion]: answerId };
    setQuizAnswers(newAnswers);

    if (currentQuestion < QUIZ_TOTAL_QUESTIONS - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      setQuizCompleted(true);
      setQuizProfile(PROFILE_RESULTS[newAnswers[0]]?.title ?? "Seu perfil financeiro");
      setView("result");
    }
  };

  const handleBackQuestion = () => {
    if (currentQuestion > 0) setCurrentQuestion(currentQuestion - 1);
    else setView("landing");
  };

  const handleStartCheckout = () => setView("checkout");

  const finishWithPassword = (password: string) => {
    setGeneratedPassword(password);
    localStorage.setItem("meu_bolso_password", password);
    setSavedPassword(password);
    setView("password");
    loadDashboardData();
  };

  const grantFromOrder = async (
    orderId: string,
    callback?: string | null
  ): Promise<string> => {
    const res = await fetch("/api/access/grant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId,
        callback: callback || null,
        quizProfile: quizProfile ?? null,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.password) {
      throw new Error(data.error || "Falha ao gerar senha de acesso");
    }
    return data.password;
  };

  /* --- PIX (inalterado no fluxo, só com afiliado) --- */
  const handlePixPayment = async () => {
    setIsProcessingPayment(true);
    setPaymentError(null);
    try {
      const callback = crypto.randomUUID();
      const res = await fetch("/api/cakto/payment/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer: customerInfo, callback, affiliateShortId: affiliateRef }),
      });
      const data = await res.json();
      if (!res.ok || !data.orderId) throw new Error(data.error || "Falha ao gerar Pix");

      setPixData({
        orderId: data.orderId,
        qrCode: data.qrCode || "",
        expirationDate: data.expirationDate || null,
      });

      const orderId = data.orderId;
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const statusRes = await fetch(`/api/cakto/order/${orderId}`);
        const statusData = await statusRes.json();
        if (statusData.status === "paid") {
          finishWithPassword(await grantFromOrder(orderId, callback));
          return;
        }
        if (["refused", "canceled", "blocked"].includes(statusData.status)) {
          throw new Error("Pagamento não aprovado. Tente novamente.");
        }
      }
      throw new Error("Tempo esgotado aguardando o pagamento Pix.");
    } catch (err: any) {
      setPaymentError(err.message || "Falha no pagamento Pix");
    } finally {
      setIsProcessingPayment(false);
    }
  };

  /* --- CARTÃO (inalterado no fluxo, só com afiliado) --- */
  const handleCardPayment = async (
    cardToken: string,
    antifraudReference: string
  ) => {
    setIsProcessingPayment(true);
    setPaymentError(null);
    try {
      const callback = crypto.randomUUID();
      const res = await fetch("/api/cakto/payment/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardToken,
          antifraudReference,
          installments,
          customer: customerInfo,
          callback,
          affiliateShortId: affiliateRef,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.orderId) throw new Error(data.error || "Falha ao processar cartão");

      if (["declined", "refused", "blocked"].includes(data.status)) {
        throw new Error("Pagamento recusado pelo banco. Tente outro cartão.");
      }
      finishWithPassword(await grantFromOrder(data.orderId, callback));
    } catch (err: any) {
      setPaymentError(err.message || "Falha no pagamento com cartão");
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleCopyPassword = () => {
    if (!generatedPassword) return;
    navigator.clipboard.writeText(generatedPassword);
    localStorage.setItem("meu_bolso_password", generatedPassword);
    setSavedPassword(generatedPassword);
    setView("dashboard");
    loadDashboardData();
  };

  const handleAutoLogin = () => {
    if (!generatedPassword) return;
    localStorage.setItem("meu_bolso_password", generatedPassword);
    setSavedPassword(generatedPassword);
    setView("dashboard");
    loadDashboardData();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const adminRes = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: loginPassword }),
      });
      const adminData = await adminRes.json();
      if (adminData.isAdmin) {
        localStorage.setItem("meu_bolso_password", loginPassword);
        setSavedPassword(loginPassword);
        setView("dashboard");
        loadDashboardData();
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("generated_password", loginPassword)
        .single();
      if (error || !data) {
        setLoginError("Senha incorreta. Tente novamente.");
        return;
      }
      localStorage.setItem("meu_bolso_password", loginPassword);
      setSavedPassword(loginPassword);
      setQuizProfile(data.quiz_profile ?? null);
      setView("dashboard");
      loadDashboardData();
    } catch {
      setLoginError("Senha incorreta. Tente novamente.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("meu_bolso_password");
    setSavedPassword(null);
    setView("landing");
    setDashboardData(null);
    setLoginPassword("");
  };

  const loadDashboardData = async () => {
    try {
      const userId = savedPassword;
      const [expensesRes, debtsRes, goalsRes] = await Promise.all([
        supabase.from("expenses").select("*").eq("user_id", userId),
        supabase.from("debts").select("*").eq("user_id", userId),
        supabase.from("goals").select("*").eq("user_id", userId),
      ]);
      setDashboardData({
        expenses: expensesRes.data || [],
        debts: debtsRes.data || [],
        goals: goalsRes.data || [],
      });
    } catch (err) {
      console.error("Erro ao carregar dashboard:", err);
    }
  };

  const totalExpenses = dashboardData?.expenses?.reduce((s: number, e: any) => s + e.value, 0) || 0;
  const totalDebts = dashboardData?.debts?.reduce((s: number, d: any) => s + d.total_value, 0) || 0;
  const totalGoals = dashboardData?.goals?.reduce((s: number, g: any) => s + g.target_value, 0) || 0;
  const profileResult = quizProfile
    ? Object.values(PROFILE_RESULTS).find((p) => p.title === quizProfile)
    : undefined;

  /* ============================================================================
     RENDER
     ============================================================================ */

  if (view === "landing") {
    return <LandingPage onStartQuiz={() => setView("quiz")} onLogin={() => setView("login")} />;
  }

  if (view === "quiz") {
    return (
      <QuizFlow
        currentQuestion={currentQuestion}
        quizAnswers={quizAnswers}
        onAnswer={handleQuizAnswer}
        onBack={handleBackQuestion}
      />
    );
  }

  if (view === "result") {
    return (
      <ResultView
        title={quizProfile ?? "Seu perfil financeiro"}
        lines={profileResult?.lines ?? PROFILE_RESULTS.D.lines}
        onContinue={handleStartCheckout}
      />
    );
  }

  if (view === "checkout") {
    return (
      <CheckoutView
        value={PAYMENT_VALUE_BRL}
        isProcessing={isProcessingPayment}
        error={paymentError}
        paymentMethod={paymentMethod}
        onSelectMethod={setPaymentMethod}
        customerInfo={customerInfo}
        onCustomerChange={setCustomerInfo}
        pixData={pixData}
        installments={installments}
        onInstallmentsChange={setInstallments}
        installmentOptions={installmentOptions}
        sdkReady={sdkReady}
        onPixPayment={handlePixPayment}
        onCardPayment={handleCardPayment}
      />
    );
  }

  if (view === "password") {
    return (
      <PasswordView
        password={generatedPassword!}
        onCopy={handleCopyPassword}
        onLogin={handleAutoLogin}
      />
    );
  }

  if (view === "login") {
    return (
      <LoginView
        onLogin={handleLogin}
        error={loginError}
        onReset={() => setView("landing")}
        password={loginPassword}
        onPasswordChange={setLoginPassword}
      />
    );
  }

  return (
    <DashboardView
      profile={quizProfile}
      totalExpenses={totalExpenses}
      totalDebts={totalDebts}
      totalGoals={totalGoals}
      expenses={dashboardData?.expenses || []}
      debts={dashboardData?.debts || []}
      goals={dashboardData?.goals || []}
      onLogout={handleLogout}
      onAddExpense={() => {}}
      onAddDebt={() => {}}
      onAddGoal={() => {}}
    />
  );
}

/* ============================================================================
   LANDING
   ============================================================================ */

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2.5" aria-label="Meu Bolso — início">
      <span className="w-10 h-10 rounded-2xl bg-brand flex items-center justify-center text-white shadow-[0_4px_0_#04523A]">
        <Wallet size={20} strokeWidth={2.4} />
      </span>
      <span className="display text-2xl">meubolso<span className="text-brand">.</span></span>
    </button>
  );
}

function DashboardMockup() {
  return (
    <div className="soft-card p-5 sm:p-7 relative overflow-hidden">
      <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-mint/50 blur-2xl" />
      <div className="relative flex items-center justify-between mb-6">
        <div>
          <p className="text-sm text-muted">Saldo disponível</p>
          <p className="display text-4xl sm:text-5xl text-dark mt-1">R$ 2.480<span className="text-xl">,00</span></p>
        </div>
        <span className="w-12 h-12 rounded-2xl bg-lime flex items-center justify-center text-dark">
          <TrendingUp size={24} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="rounded-2xl bg-canvas p-4">
          <p className="text-xs text-muted">Gastos do mês</p>
          <p className="display text-xl mt-1">R$ 1.235,40</p>
        </div>
        <div className="rounded-2xl bg-canvas p-4">
          <p className="text-xs text-muted">Economizado</p>
          <p className="display text-xl mt-1 text-brand">R$ 680,00</p>
        </div>
      </div>
      {/* barrinhas */}
      <div className="flex items-end gap-2 h-28 rounded-2xl bg-canvas p-4 mb-5">
        {[40, 65, 48, 82, 56, 72, 95].map((h, i) => (
          <div key={i} className="flex-1 rounded-lg bg-mint" style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className="rounded-2xl bg-mint/60 p-4">
        <div className="flex justify-between text-sm mb-2">
          <span className="font-bold">Viagem para o litoral</span>
          <span className="text-brand font-bold">68%</span>
        </div>
        <div className="h-3 rounded-full bg-white/70 overflow-hidden">
          <div className="h-full w-[68%] rounded-full bg-brand" />
        </div>
      </div>
      <div className="absolute -bottom-5 -left-5 opacity-95">
        <Mascot mood="happy" size={104} />
      </div>
    </div>
  );
}

function LandingPage({ onStartQuiz, onLogin }: { onStartQuiz: () => void; onLogin: () => void }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 bg-canvas/90 backdrop-blur-xl border-b border-line">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <Brand onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
          <button onClick={onLogin} className="text-sm font-bold text-ink hover:text-brand transition-colors">
            Entrar
          </button>
        </div>
      </header>

      <main>
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-20 sm:pb-28">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-sm font-bold text-dark mb-8">
                <Sparkles size={16} /> Menos aperto, mais possibilidades
              </span>
              <h1 className="display text-[2.75rem] leading-[1.04] sm:text-6xl lg:text-7xl">
                Um bolso<br />
                organizado.<br />
                <span className="text-brand">Uma vida mais sua.</span>
              </h1>
              <p className="mt-7 text-base sm:text-lg text-muted leading-relaxed max-w-lg">
                Controle seus gastos, entenda seu dinheiro e chegue mais perto dos seus sonhos — no seu ritmo, sem planilha complicada.
              </p>
              <button
                onClick={onStartQuiz}
                className="btn-3d mt-9 px-8 py-4 text-base sm:text-lg inline-flex items-center gap-3"
              >
                Descobrir meu perfil <ArrowRight size={20} />
              </button>
              <p className="mt-4 text-sm text-muted">3 perguntas rápidas · leva menos de 1 minuto</p>
            </div>
            <div className="order-first lg:order-last">
              <DashboardMockup />
            </div>
          </div>
        </section>

        {/* Benefícios */}
        <section className="py-20 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <h2 className="display text-4xl sm:text-5xl text-center mb-4">Tudo o que seu bolso precisa</h2>
            <p className="text-muted text-center max-w-xl mx-auto mb-14">
              Simples de usar, feito para a vida real — e para o celular.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <Benefit icon={<Wallet size={32} />} title="Seu mês na mão" text="Registre entradas e saídas em segundos e veja seu saldo sempre atualizado." />
              <Benefit icon={<Target size={32} />} title="Sonhos com plano" text="Crie metas, acompanhe cada passo e comemore quando chegar lá." />
              <Benefit icon={<BarChart3 size={32} />} title="Relatórios claros" text="Descubra para onde vai seu dinheiro com gráficos simples por categoria." />
              <Benefit icon={<ShieldCheck size={32} />} title="Só seu, só seu" text="Conta individual e registros protegidos. Nada é compartilhado." />
            </div>
          </div>
        </section>

        {/* Depoimentos */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <h2 className="display text-4xl sm:text-5xl text-center mb-14">Quem usa, conta</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="soft-card p-6">
                <div className="flex gap-1 text-lime mb-4 text-xl">★★★★★</div>
                <p className="text-muted leading-relaxed mb-5">“{t.text}”</p>
                <p className="font-bold text-dark">{t.name}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-muted mt-6">Depoimentos ilustrativos.</p>
        </section>

        {/* FAQ */}
        <section className="bg-white py-20 sm:py-24">
          <div className="max-w-3xl mx-auto px-5 sm:px-8">
            <h2 className="display text-4xl sm:text-5xl text-center mb-12">Dúvidas frequentes</h2>
            <div className="space-y-3">
              {FAQ.map((item) => (
                <details key={item.q} className="group rounded-2xl border-2 border-line bg-canvas open:border-brand/30">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-4 p-5 font-bold text-dark">
                    {item.q}
                    <ChevronDown size={20} className="text-brand transition-transform group-open:rotate-180 shrink-0" />
                  </summary>
                  <p className="px-5 pb-5 text-muted leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="rounded-[32px] bg-dark text-white p-8 sm:p-14 flex flex-col md:flex-row items-center justify-between gap-10">
            <div className="max-w-xl">
              <h3 className="display text-3xl sm:text-4xl mb-3">Um pouco hoje. Mais liberdade amanhã.</h3>
              <p className="text-mint">Crie sua conta e dê o primeiro passo.</p>
            </div>
            <button onClick={onStartQuiz} className="btn-lime px-8 py-4 text-base inline-flex items-center gap-3 shrink-0">
              Descobrir meu perfil <ArrowRight size={19} />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row justify-between items-center gap-4">
          <Brand />
          <p className="text-sm text-muted">© 2026 Meu Bolso · Seu dinheiro. Suas escolhas.</p>
        </div>
      </footer>
    </div>
  );
}

function Benefit({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="soft-card p-6 hover:-translate-y-1 transition-transform">
      <div className="w-16 h-16 rounded-2xl bg-mint flex items-center justify-center text-brand mb-6">
        {icon}
      </div>
      <h3 className="display text-xl mb-3">{title}</h3>
      <p className="text-muted leading-relaxed">{text}</p>
    </div>
  );
}

/* ============================================================================
   QUIZ
   ============================================================================ */

function QuizFlow({
  currentQuestion,
  quizAnswers,
  onAnswer,
  onBack,
}: {
  currentQuestion: number;
  quizAnswers: Record<number, string>;
  onAnswer: (id: string) => void;
  onBack: () => void;
}) {
  const reduce = useReducedMotion();
  const question = QUIZ_QUESTIONS[currentQuestion];
  const answered = quizAnswers[currentQuestion];
  const spring = { type: "spring" as const, stiffness: 300, damping: 24 };
  const progress = ((currentQuestion + 1) / QUIZ_TOTAL_QUESTIONS) * 100;

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="max-w-2xl w-full mx-auto px-5 pt-8 pb-4 flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-muted hover:text-brand">
          <ArrowLeft size={18} /> Voltar
        </button>
        <span className="text-sm font-bold text-muted">Pergunta {currentQuestion + 1} de {QUIZ_TOTAL_QUESTIONS}</span>
      </header>

      <div className="max-w-2xl w-full mx-auto px-5 pt-4 pb-3">
        <div className="h-3 rounded-full bg-line overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-brand"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={reduce ? { duration: 0 } : spring}
          />
        </div>
      </div>

      <main className="flex-1 flex items-center justify-center px-5 pb-16 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentQuestion}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -60 }}
            transition={reduce ? { duration: 0.01 } : spring}
            className="w-full max-w-2xl"
          >
            <div className="flex items-start gap-4 mb-9">
              <div className="shrink-0 w-20 h-20 rounded-3xl bg-mint flex items-center justify-center">
                <Mascot mood="thinking" size={78} />
              </div>
              <h1 className="display text-3xl sm:text-4xl leading-tight pt-1">{question.question}</h1>
            </div>

            <div className="space-y-3">
              {question.options.map((opt) => {
                const selected = answered === opt.id;
                return (
                  <motion.button
                    key={opt.id}
                    onClick={() => onAnswer(opt.id)}
                    whileTap={reduce ? undefined : { scale: 0.97 }}
                    animate={selected && !reduce ? { y: [0, -8, 0] } : { y: 0 }}
                    transition={reduce ? { duration: 0 } : spring}
                    className={`w-full text-left rounded-2xl px-5 py-5 border-2 flex items-center gap-4 transition-colors ${
                      selected
                        ? "border-brand bg-mint/60"
                        : "border-line bg-white hover:border-brand/50"
                    }`}
                  >
                    <span className={`w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-sm ${
                      selected ? "bg-brand border-brand text-white" : "border-line text-muted"
                    }`}>{String.fromCharCode(65 + question.options.indexOf(opt))}</span>
                    <span className={`font-bold text-base sm:text-lg ${selected ? "text-dark" : "text-ink"}`}>{opt.text}</span>
                    {selected && <CheckCircle2 className="ml-auto text-brand shrink-0" size={22} />}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function ResultView({
  title,
  lines,
  onContinue,
}: {
  title: string;
  lines: string[];
  onContinue: () => void;
}) {
  const reduce = useReducedMotion();
  const spring = { type: "spring" as const, stiffness: 300, damping: 24 };
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-5 py-14 relative overflow-hidden">
      {!reduce && <Confetti pieces={22} />}
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduce ? { duration: 0.01 } : spring}
        className="soft-card w-full max-w-xl p-7 sm:p-10 text-center relative overflow-hidden"
      >
        <div className="flex justify-center mb-2">
          <Mascot mood="celebrating" size={170} />
        </div>
        <span className="inline-block rounded-full bg-lime px-4 py-1.5 text-sm font-bold text-dark mb-5">
          Seu resultado chegou 🎉
        </span>
        <h1 className="display text-3xl sm:text-4xl mb-6">{title}</h1>
        <div className="text-left space-y-3 mb-9">
          {lines.map((line) => (
            <div key={line} className="flex gap-3 rounded-2xl bg-canvas p-4">
              <CheckCircle2 className="text-brand shrink-0 mt-0.5" size={20} />
              <p className="text-muted leading-relaxed">{line}</p>
            </div>
          ))}
        </div>
        <button onClick={onContinue} className="btn-3d w-full py-4 text-base inline-flex items-center justify-center gap-3">
          Quero começar agora <ArrowRight size={19} />
        </button>
        <p className="mt-4 text-sm text-muted">Acesso imediato por um pagamento único de R$ 47,90</p>
      </motion.div>
    </div>
  );
}

/* ============================================================================
   CHECKOUT
   ============================================================================ */

function CheckoutView({
  value,
  isProcessing,
  error,
  paymentMethod,
  onSelectMethod,
  customerInfo,
  onCustomerChange,
  pixData,
  installments,
  onInstallmentsChange,
  installmentOptions,
  sdkReady,
  onPixPayment,
  onCardPayment,
}: {
  value: number;
  isProcessing: boolean;
  error: string | null;
  paymentMethod: "pix" | "card";
  onSelectMethod: (m: "pix" | "card") => void;
  customerInfo: { name: string; email: string; docNumber: string; phone: string };
  onCustomerChange: (c: { name: string; email: string; docNumber: string; phone: string }) => void;
  pixData: { orderId: string; qrCode: string; expirationDate: string | null } | null;
  installments: number;
  onInstallmentsChange: (n: number) => void;
  installmentOptions: Installment[];
  sdkReady: boolean;
  onPixPayment: () => void;
  onCardPayment: (cardToken: string, antifraudReference: string) => void;
}) {
  const [card, setCard] = useState({ holderName: "", cardNumber: "", expMonth: "", expYear: "", cvv: "" });
  const [cardError, setCardError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const sdkRef = useRef<any>(null);
  const reduce = useReducedMotion();
  const spring = { type: "spring" as const, stiffness: 300, damping: 24 };

  useEffect(() => {
    if (!sdkReady) return;
    const Cakto = (window as any).Cakto;
    if (!Cakto?.CaktoSDK) return;
    const clientId = process.env.NEXT_PUBLIC_CAKTO_CLIENT_ID;
    if (!clientId) return;
    sdkRef.current = new Cakto.CaktoSDK({ client_id: clientId });
    sdkRef.current.initAntifraud().catch(() => {});
  }, [sdkReady]);

  const validateCustomer = () => {
    if (!customerInfo.name.trim() || !customerInfo.email.trim()) {
      setFormError("Informe seu nome e e-mail para liberar o acesso.");
      return false;
    }
    if (!/^\S+@\S+\.\S+$/.test(customerInfo.email.trim())) {
      setFormError("Digite um e-mail válido.");
      return false;
    }
    setFormError(null);
    return true;
  };

  const payWithPix = () => {
    if (!validateCustomer()) return;
    onPixPayment();
  };

  const handleCardSubmit = async () => {
    setCardError(null);
    if (!validateCustomer()) return;
    const sdk = sdkRef.current;
    if (!sdk) {
      setCardError("SDK da CAKTO não carregado. Verifique NEXT_PUBLIC_CAKTO_CLIENT_ID.");
      return;
    }
    if (!card.cardNumber || !card.cvv || !card.expMonth || !card.expYear) {
      setCardError("Preencha os dados do cartão.");
      return;
    }
    try {
      const { cardToken } = await sdk.createToken({
        holderName: card.holderName || customerInfo.name,
        cardNumber: card.cardNumber.replace(/\D/g, ""),
        cvv: card.cvv,
        expMonth: card.expMonth,
        expYear: card.expYear,
      });
      await sdk.completeAntifraudProfile().catch(() => {});
      const reference = sdk.getAntifraudReference?.() || `mb_${Date.now()}`;
      sdk.cleanupAntifraud?.();
      onCardPayment(cardToken, reference);
    } catch (err: any) {
      setCardError(err?.message || "Não foi possível tokenizar o cartão. Confira os dados.");
    }
  };

  const methods = [
    { id: "pix" as const, label: "Pix", emoji: "⚡" },
    { id: "card" as const, label: "Cartão de crédito", emoji: "💳" },
  ];

  const selectedInstallment = installmentOptions.find((i) => i.installments === installments);
  const installmentLabel =
    installments === 1
      ? `À vista ${formatCurrency(value)}`
      : `${installments}x de ${formatCurrency(
          value * (1 + (selectedInstallment?.interestPercentage ?? 0) / 100) / installments
        )}${selectedInstallment?.interestPercentage ? ` (juros ${selectedInstallment.interestPercentage}%)` : " sem juros"}`;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="bg-white border-b border-line">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <Brand />
          <a href="/" className="text-sm font-bold text-brand hover:underline">← Voltar</a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="text-center mb-12">
          <span className="inline-block rounded-full bg-mint px-4 py-2 text-sm font-bold text-dark mb-6">
            <Lock size={14} className="inline mr-1" /> Pagamento seguro
          </span>
          <h1 className="display text-4xl sm:text-5xl">Finalizar compra</h1>
          <p className="display text-6xl sm:text-7xl text-brand mt-4">{formatCurrency(value)}</p>
          <p className="text-muted mt-2">Pagamento único · acesso imediato</p>
        </div>

        {(error || formError) && (
          <div className="mb-8 p-4 rounded-2xl border-2 border-red-200 bg-red-50 text-red-700 text-sm flex items-center gap-3">
            <XCircle size={20} /> <span>{error || formError}</span>
          </div>
        )}

        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-7 items-start">
          <div>
            {/* Abas animadas */}
            <div className="flex gap-2 bg-white rounded-2xl border-2 border-line p-2 mb-6">
              {methods.map((m) => (
                <button
                  key={m.id}
                  onClick={() => onSelectMethod(m.id)}
                  className={`relative flex-1 py-3.5 rounded-xl font-bold text-sm transition-colors ${
                    paymentMethod === m.id ? "text-white" : "text-muted hover:text-brand"
                  }`}
                >
                  {paymentMethod === m.id && !reduce && (
                    <motion.span
                      layoutId="method-pill"
                      className="absolute inset-0 rounded-xl bg-brand"
                      transition={spring}
                    />
                  )}
                  {paymentMethod === m.id && reduce && <span className="absolute inset-0 rounded-xl bg-brand" />}
                  <span className="relative z-10">{m.emoji} {m.label}</span>
                </button>
              ))}
            </div>

            <div className="soft-card p-6 sm:p-8">
              {/* Dados obrigatórios */}
              <h2 className="display text-2xl mb-1">Seus dados</h2>
              <p className="text-muted text-sm mb-5">Precisamos deles para liberar seu acesso.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-sm font-bold mb-2">Nome completo *</span>
                  <input value={customerInfo.name} onChange={(e) => onCustomerChange({ ...customerInfo, name: e.target.value })} placeholder="Seu nome" className="input-soft w-full px-4 py-3.5" />
                </label>
                <label className="block">
                  <span className="block text-sm font-bold mb-2">E-mail *</span>
                  <input type="email" value={customerInfo.email} onChange={(e) => onCustomerChange({ ...customerInfo, email: e.target.value })} placeholder="voce@email.com" className="input-soft w-full px-4 py-3.5" />
                </label>
                <label className="block">
                  <span className="block text-sm font-bold mb-2">CPF <span className="font-normal text-muted">(opcional)</span></span>
                  <input inputMode="numeric" value={customerInfo.docNumber} onChange={(e) => onCustomerChange({ ...customerInfo, docNumber: e.target.value })} placeholder="000.000.000-00" className="input-soft w-full px-4 py-3.5" />
                </label>
                <label className="block">
                  <span className="block text-sm font-bold mb-2">Celular <span className="font-normal text-muted">(opcional)</span></span>
                  <input inputMode="tel" value={customerInfo.phone} onChange={(e) => onCustomerChange({ ...customerInfo, phone: e.target.value })} placeholder="(00) 00000-0000" className="input-soft w-full px-4 py-3.5" />
                </label>
              </div>

              <div className="h-px bg-line my-8" />

              <AnimatePresence mode="wait" initial={false}>
                {paymentMethod === "pix" ? (
                  <motion.div key="pix" initial={reduce ? { opacity: 0 } : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -30 }} transition={reduce ? { duration: 0.01 } : spring}>
                    <h2 className="display text-2xl mb-1">⚡ Pagar com Pix</h2>
                    <p className="text-muted text-sm mb-6">Escaneie o QR Code no app do seu banco.</p>
                    {pixData ? (
                      <div className="text-center">
                        <div className="inline-block p-5 bg-white rounded-3xl border-2 border-line mb-4">
                          {pixData.qrCode ? (
                            <QRCodeSVG value={pixData.qrCode} size={196} bgColor="#ffffff" fgColor="#067A57" level="M" />
                          ) : (
                            <div className="w-48 h-48 flex items-center justify-center"><Mascot mood="happy" size={120} /></div>
                          )}
                        </div>
                        <button onClick={() => navigator.clipboard.writeText(pixData.qrCode)} className="btn-3d px-6 py-3.5">Copiar código Pix</button>
                        <div className="mt-6 flex items-center justify-center gap-2 text-sm font-bold text-brand">
                          <span className="w-2.5 h-2.5 bg-brand rounded-full animate-pulse" /> Aguardando pagamento…
                        </div>
                      </div>
                    ) : (
                      <button onClick={payWithPix} disabled={isProcessing} className="btn-3d w-full py-4 text-base">
                        {isProcessing ? "Gerando Pix…" : `Gerar Pix — ${formatCurrency(value)}`}
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="card" initial={reduce ? { opacity: 0 } : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -30 }} transition={reduce ? { duration: 0.01 } : spring}>
                    <h2 className="display text-2xl mb-1">💳 Cartão de crédito</h2>
                    <p className="text-muted text-sm mb-6">Seus dados são tokenizados pela CAKTO e nunca chegam ao nosso servidor.</p>
                    <div className="space-y-4">
                      <label className="block"><span className="block text-sm font-bold mb-2">Nome impresso no cartão</span><input value={card.holderName} onChange={(e) => setCard({ ...card, holderName: e.target.value })} placeholder="Como está no cartão" className="input-soft w-full px-4 py-3.5" /></label>
                      <label className="block"><span className="block text-sm font-bold mb-2">Número do cartão</span><input inputMode="numeric" value={card.cardNumber} onChange={(e) => setCard({ ...card, cardNumber: e.target.value })} placeholder="0000 0000 0000 0000" className="input-soft w-full px-4 py-3.5" /></label>
                      <div className="grid grid-cols-3 gap-3">
                        <label className="block"><span className="block text-sm font-bold mb-2">Mês</span><input inputMode="numeric" maxLength={2} value={card.expMonth} onChange={(e) => setCard({ ...card, expMonth: e.target.value })} placeholder="12" className="input-soft w-full px-4 py-3.5" /></label>
                        <label className="block"><span className="block text-sm font-bold mb-2">Ano</span><input inputMode="numeric" maxLength={4} value={card.expYear} onChange={(e) => setCard({ ...card, expYear: e.target.value })} placeholder="2030" className="input-soft w-full px-4 py-3.5" /></label>
                        <label className="block"><span className="block text-sm font-bold mb-2">CVV</span><input inputMode="numeric" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value })} placeholder="123" className="input-soft w-full px-4 py-3.5" /></label>
                      </div>
                      {installmentOptions.length > 1 ? (
                        <label className="block"><span className="block text-sm font-bold mb-2">Parcelamento</span>
                          <select value={installments} onChange={(e) => onInstallmentsChange(Number(e.target.value))} className="input-soft w-full px-4 py-3.5">
                            {installmentOptions.map((i) => (
                              <option key={i.installments} value={i.installments}>
                                {i.installments}x de {formatCurrency(value * (1 + i.interestPercentage / 100) / i.installments)}{i.interestPercentage ? ` (juros ${i.interestPercentage}%)` : " sem juros"}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <p className="text-sm text-muted">Pagamento à vista — a CAKTO não ofereceu parcelamento para esta oferta.</p>
                      )}
                    </div>
                    {cardError && <p className="mt-4 text-sm font-bold text-red-700">{cardError}</p>}
                    <button onClick={handleCardSubmit} disabled={isProcessing} className="btn-3d w-full py-4 text-base mt-8 inline-flex items-center justify-center gap-2">
                      {isProcessing ? "Processando via CAKTO…" : <>Pagar {formatCurrency(value)} <CreditCard size={19} /></>}
                    </button>
                    {installments > 1 && <p className="text-center text-sm text-muted mt-3">{installmentLabel}</p>}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-center gap-2 mt-7 text-sm text-muted">
                <ShieldCheck size={18} className="text-brand" /> Pagamento seguro com criptografia pela CAKTO
              </div>
            </div>
          </div>

          {/* Resumo */}
          <aside className="soft-card p-6 sm:p-7 lg:sticky lg:top-28">
            <h2 className="display text-2xl mb-5">O que está incluso</h2>
            <div className="space-y-4 mb-7">
              {[
                ["Ganhos e gastos", "veja para onde vai cada real"],
                ["Categorias", "entenda seus principais gastos"],
                ["Relatórios", "clareza sobre o seu mês"],
                ["Metas e poupança", "acompanhe cada conquista"],
              ].map(([title, sub]) => (
                <div key={title} className="flex gap-3">
                  <span className="w-7 h-7 shrink-0 rounded-full bg-mint flex items-center justify-center text-brand"><CheckCircle2 size={17} /></span>
                  <div><p className="font-bold text-dark text-sm">{title}</p><p className="text-sm text-muted">{sub}</p></div>
                </div>
              ))}
            </div>
            <div className="h-px bg-line mb-5" />
            <div className="flex justify-between items-center mb-2"><span className="text-muted">Total</span><span className="display text-3xl text-dark">{formatCurrency(value)}</span></div>
            <p className="text-sm text-muted">Uma vez. Sem mensalidade.</p>
            <div className="mt-6 rounded-2xl bg-mint/60 p-4 flex gap-3">
              <Sparkles className="text-brand shrink-0" size={20} />
              <p className="text-sm text-dark"><strong>Garantia de 7 dias.</strong> Se não gostar, solicite o reembolso.</p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

/* ============================================================================
   SUCESSO / SENHA
   ============================================================================ */

function PasswordView({
  password,
  onCopy,
  onLogin,
}: {
  password: string;
  onCopy: () => void;
  onLogin: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-5 py-14 relative overflow-hidden">
      {!reduce && <Confetti pieces={24} />}
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduce ? { duration: 0.01 } : { type: "spring", stiffness: 300, damping: 24 }}
        className="soft-card w-full max-w-lg p-7 sm:p-10 text-center relative"
      >
        <Mascot mood="celebrating" size={150} className="mx-auto" />
        <h1 className="display text-3xl sm:text-4xl mt-3">Pagamento aprovado! 🎉</h1>
        <p className="text-muted mt-3 mb-8">Sua senha de acesso foi gerada. Guarde bem — ela é o seu login.</p>

        <div className="rounded-2xl bg-canvas border-2 border-line p-5 flex items-center justify-between gap-4 mb-3">
          <span className="display text-3xl tracking-widest text-dark">{password}</span>
          <button onClick={onCopy} className="text-sm font-bold text-brand hover:underline">Copiar</button>
        </div>
        <p className="text-sm text-muted mb-8">Sem e-mail, sem complicação. Só essa senha.</p>

        <button onClick={onLogin} className="btn-3d w-full py-4 text-base inline-flex items-center justify-center gap-3">
          Criar minha conta <ArrowRight size={19} />
        </button>
      </motion.div>
    </div>
  );
}

/* ============================================================================
   LOGIN
   ============================================================================ */

function LoginView({
  onLogin,
  error,
  onReset,
  password,
  onPasswordChange,
}: {
  onLogin: (e: React.FormEvent) => void;
  error: string | null;
  onReset: () => void;
  password: string;
  onPasswordChange: (v: string) => void;
}) {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-5 py-14">
      <div className="soft-card w-full max-w-md p-7 sm:p-10">
        <Brand />
        <h1 className="display text-3xl sm:text-4xl mt-9 mb-2">Entrar na minha conta</h1>
        <p className="text-muted mb-8">Digite apenas a senha gerada no pagamento.</p>
        {error && (
          <div className="mb-6 p-4 rounded-2xl border-2 border-red-200 bg-red-50 text-red-700 text-sm flex items-center gap-3">
            <XCircle size={20} /> {error}
          </div>
        )}
        <form onSubmit={onLogin} className="space-y-5">
          <label className="block">
            <span className="block text-sm font-bold mb-2">Senha de acesso</span>
            <input type="password" placeholder="A7B3C4D5" value={password} onChange={(e) => onPasswordChange(e.target.value)} className="input-soft w-full px-4 py-4 text-lg" />
          </label>
          <button type="submit" className="btn-3d w-full py-4 text-base">Entrar na Minha Conta</button>
        </form>
        <div className="mt-8 pt-6 border-t border-line text-center">
          <p className="text-sm text-muted">
            Não tem uma senha?{" "}
            <button onClick={onReset} className="text-brand font-bold hover:underline">Voltar ao início</button>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   DASHBOARD
   ============================================================================ */

function DashboardView({
  profile,
  totalExpenses,
  totalDebts,
  totalGoals,
  expenses,
  debts,
  goals,
  onLogout,
  onAddExpense,
  onAddDebt,
  onAddGoal,
}: {
  profile: string | null;
  totalExpenses: number;
  totalDebts: number;
  totalGoals: number;
  expenses: any[];
  debts: any[];
  goals: any[];
  onLogout: () => void;
  onAddExpense: () => void;
  onAddDebt: () => void;
  onAddGoal: () => void;
}) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="bg-white border-b border-line sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <Brand />
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted hidden sm:block">Bem-vindo, {profile ?? "Usuário"}</span>
            <button onClick={onLogout} className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-line text-sm font-bold text-muted hover:text-brand hover:border-brand transition-colors">
              <LogOut size={17} /> <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12 space-y-8">
        <div>
          <h1 className="display text-4xl sm:text-5xl mb-2">Olá, <span className="text-brand">{profile ?? "usuário"}</span>!</h1>
          <p className="text-muted">Aqui está o resumo das suas finanças.</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-5">
          <StatCard icon={<DollarSign size={24} />} label="Saldo disponível" value="R$ 0,00" tone="mint" />
          <StatCard icon={<BarChart3 size={24} />} label="Gastos do mês" value={formatCurrency(totalExpenses)} tone="red" />
          <StatCard icon={<CreditCard size={24} />} label="Dívidas ativas" value={formatCurrency(totalDebts)} tone="amber" />
        </div>

        <div className="grid lg:grid-cols-3 gap-5">
          <div className="soft-card p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-6">
              <h2 className="display text-2xl">Gastos do mês</h2>
              <button onClick={onAddExpense} className="btn-3d px-4 py-2.5 text-xs inline-flex items-center gap-2"><Plus size={15} /> Adicionar despesa</button>
            </div>
            <div className="h-64 rounded-2xl bg-canvas flex items-center justify-center text-muted text-sm">
              Gráfico de gastos mensais
            </div>
            <h3 className="font-bold text-muted text-sm uppercase tracking-wide mt-8 mb-3">Últimas despesas</h3>
            {expenses.length ? expenses.slice(0, 5).map((e) => (
              <div key={e.id} className="flex justify-between py-3 border-b border-line text-sm last:border-0">
                <span>{e.description}</span><span className="font-bold text-red-600">- {formatCurrency(e.value)}</span>
              </div>
            )) : <p className="text-muted text-sm py-4">Nenhuma despesa cadastrada</p>}
          </div>

          <div className="soft-card p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="display text-2xl">Dívidas</h2>
              <button onClick={onAddDebt} className="btn-3d px-4 py-2.5 text-xs inline-flex items-center gap-2"><Plus size={15} /> Registrar</button>
            </div>
            {debts.length ? debts.slice(0, 5).map((d) => (
              <div key={d.id} className="py-3 border-b border-line text-sm last:border-0">
                <div className="flex justify-between mb-1"><span className="font-bold">{d.name}</span><span className="text-muted">{d.due_date}</span></div>
                <span className="font-bold text-red-600">{formatCurrency(d.total_value)}</span>
              </div>
            )) : <p className="text-muted text-sm py-4">Nenhuma dívida cadastrada</p>}
          </div>
        </div>

        <div className="soft-card p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="display text-2xl">Metas e poupança</h2>
            <button onClick={onAddGoal} className="btn-3d px-4 py-2.5 text-xs inline-flex items-center gap-2"><Plus size={15} /> Nova meta</button>
          </div>
          {goals.length ? goals.map((g) => {
            const p = Math.min((g.current_value / g.target_value) * 100, 100);
            return (
              <div key={g.id} className="mb-5">
                <div className="flex justify-between text-sm mb-2"><span className="font-bold">{g.title}</span><span className="text-muted">{formatCurrency(g.current_value)} / {formatCurrency(g.target_value)}</span></div>
                <div className="h-3 rounded-full bg-line overflow-hidden"><div className="h-full bg-brand rounded-full" style={{ width: `${p}%` }} /></div>
                {p >= 100 && <p className="text-sm font-bold text-brand mt-2">Meta alcançada! 🎉</p>}
              </div>
            );
          }) : <p className="text-muted text-sm py-4">Nenhuma meta cadastrada. Crie sua primeira meta!</p>}
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="soft-card p-6"><h2 className="display text-2xl mb-5">Ingressos vs egressos</h2><div className="h-56 rounded-2xl bg-canvas flex items-center justify-center text-muted text-sm">Gráfico de pizza</div></div>
          <div className="soft-card p-6"><h2 className="display text-2xl mb-5">Resumo</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-muted">Gastos este mês</span><span className="font-bold">{formatCurrency(totalExpenses)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Dívidas ativas</span><span className="font-bold">{debts.length} itens</span></div>
              <div className="flex justify-between"><span className="text-muted">Metas em andamento</span><span className="font-bold">{goals.length} itens</span></div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "mint" | "red" | "amber" }) {
  const colors = { mint: "bg-mint text-brand", red: "bg-red-50 text-red-600", amber: "bg-amber-50 text-amber-600" };
  return (
    <div className="soft-card p-6 flex items-center justify-between">
      <div><p className="text-sm text-muted">{label}</p><p className="display text-2xl sm:text-3xl mt-1">{value}</p></div>
      <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${colors[tone]}`}>{icon}</span>
    </div>
  );
}
