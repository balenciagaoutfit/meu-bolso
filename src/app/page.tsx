"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Lock,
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
  Clock,
  Menu,
  X,
  ChevronRight,
  PiggyBank,
  Wallet,
  Shield,
  Target as TargetIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

/* ============================================================================
   CONFIGURAÇÕES
   ============================================================================ */

const PAYMENT_VALUE_BRL = 47.90;
const PAYMENT_VALUE_CENTS = 4790;
const QUIZ_TOTAL_QUESTIONS = 3;

/* ============================================================================
   QUIZ DATA
   ============================================================================ */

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
      { id: "A", text: "Básico - estou começando agora" },
      { id: "B", text: "Intermediário - já tenho alguns conhecimentos" },
      { id: "C", text: "Avançado - entendo bem do assunto" },
      { id: "D", text: "Nenhum - nunca estudei sobre isso" },
    ],
  },
  {
    id: 3,
    question: "Qual é o seu principal objetivo?",
    options: [
      { id: "A", text: "Sair das dívidas" },
      { id: "B", text: "Criar uma reserva de emergência" },
      { id: "C", text: "Economizar para um sonho (viagem, carro, casa)" },
      { id: "D", text: "Ter controle total do meu dinheiro" },
    ],
  },
];

/* ============================================================================
   UTILITÁRIOS
   ============================================================================ */

const generatePassword = (): string => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

/* ============================================================================
   COMPONENTE PRINCIPAL - PÁGINA
   ============================================================================ */

export default function Home() {
  const [view, setView] = useState<"landing" | "checkout" | "password" | "login" | "dashboard">(
    "landing"
  );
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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = localStorage.getItem("meu_bolso_password");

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
  }, []);

  const handleQuizAnswer = (answerId: string) => {
    const newAnswers = { ...quizAnswers, [currentQuestion]: answerId };
    setQuizAnswers(newAnswers);

    if (currentQuestion < QUIZ_TOTAL_QUESTIONS - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      setQuizCompleted(true);
      const profile = calculateQuizProfile(newAnswers);
      setQuizProfile(profile);
      setView("checkout");
    }
  };

  const calculateQuizProfile = (answers: Record<number, string>): string => {
    const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    Object.values(answers).forEach((a) => {
      if (counts[a] !== undefined) counts[a]++;
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const profiles: Record<string, string> = {
      A: "Controlador Cauteloso",
      B: "Economista Disciplinado",
      C: "Organizador Prático",
      D: "Explorador Financeiro",
    };
    return profiles[top] || "Perfil Financeiro";
  };

  const handleSkipQuiz = () => {
    setQuizCompleted(true);
    setView("checkout");
  };

  /** Finaliza: salva senha no navegador e mostra a tela de senha gerada. */
  const finishWithPassword = (password: string) => {
    setGeneratedPassword(password);
    localStorage.setItem("meu_bolso_password", password);
    setSavedPassword(password);
    setView("password");
    loadDashboardData();
  };

  /** Gera a senha no backend (idempotente) a partir de um pedido pago. */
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

  /** Pix: cria cobrança e faz polling até o pagamento ser aprovado. */
  const handlePixPayment = async () => {
    setIsProcessingPayment(true);
    setPaymentError(null);

    try {
      const callback = crypto.randomUUID();
      const res = await fetch("/api/cakto/payment/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer: customerInfo, callback }),
      });
      const data = await res.json();
      if (!res.ok || !data.orderId) {
        throw new Error(data.error || "Falha ao gerar Pix");
      }

      setPixData({
        orderId: data.orderId,
        qrCode: data.qrCode || "",
        expirationDate: data.expirationDate || null,
      });

      // Polling do status do pedido
      const orderId = data.orderId;
      const maxAttempts = 120; // ~4 minutos (2s cada)
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const statusRes = await fetch(`/api/cakto/order/${orderId}`);
        const statusData = await statusRes.json();

        if (statusData.status === "paid") {
          const password = await grantFromOrder(orderId, callback);
          finishWithPassword(password);
          return;
        }
        if (
          statusData.status === "refused" ||
          statusData.status === "canceled" ||
          statusData.status === "blocked"
        ) {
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

  /** Cartão: tokeniza no browser via SDK da CAKTO e cria a cobrança. */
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
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.orderId) {
        throw new Error(data.error || "Falha ao processar cartão");
      }

      if (data.status === "paid") {
        const password = await grantFromOrder(data.orderId, callback);
        finishWithPassword(password);
      } else if (
        data.status === "declined" ||
        data.status === "refused" ||
        data.status === "blocked"
      ) {
        throw new Error("Pagamento recusado pelo banco. Tente outro cartão.");
      } else {
        // Status intermediário: aguarda confirmação
        const password = await grantFromOrder(data.orderId, callback);
        finishWithPassword(password);
      }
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
      // 1) Verifica senha de admin (configurada na Vercel)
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

      // 2) Verifica senha gerada no pagamento (Supabase)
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
    } catch (err: any) {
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

  const totalExpenses = dashboardData?.expenses?.reduce((sum: number, e: any) => sum + e.value, 0) || 0;
  const totalDebts = dashboardData?.debts?.reduce((sum: number, d: any) => sum + d.total_value, 0) || 0;
  const totalGoals = dashboardData?.goals?.reduce((sum: number, g: any) => sum + g.target_value, 0) || 0;

  /* ============================================================================
     RENDER POR VIEW
     ============================================================================ */

  if (view === "landing") {
    return (
      <LandingPageView
        currentQuestion={currentQuestion}
        quizAnswers={quizAnswers}
        quizCompleted={quizCompleted}
        handleQuizAnswer={handleQuizAnswer}
        handleSkipQuiz={handleSkipQuiz}
        onLogin={() => setView("login")}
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
        sdkReady={sdkReady}
        onPixPayment={handlePixPayment}
        onCardPayment={handleCardPayment}
      />
    );
  }

  if (view === "password") {
    return <PasswordView password={generatedPassword!} onCopy={handleCopyPassword} onLogin={handleAutoLogin} />;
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
   LANDING PAGE - EXATAMENTE COMO NA IMAGEM
   ============================================================================ */

function LandingPageView({
  currentQuestion,
  quizAnswers,
  quizCompleted,
  handleQuizAnswer,
  handleSkipQuiz,
  onLogin,
}: {
  currentQuestion: number;
  quizAnswers: Record<number, string>;
  quizCompleted: boolean;
  handleQuizAnswer: (answerId: string) => void;
  handleSkipQuiz: () => void;
  onLogin: () => void;
}) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Navbar — minimalista */}
      <nav className="max-w-6xl mx-auto px-6 lg:px-8 h-24 flex items-center justify-between border-b border-line">
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-3 group">
          <span className="w-9 h-9 rounded-full border border-ink/20 flex items-center justify-center group-hover:bg-ink group-hover:text-paper transition-colors">
            <Wallet size={17} strokeWidth={1.5} />
          </span>
          <span className="font-display text-2xl tracking-tight">meubolso<span className="text-accent">.</span></span>
        </button>
        <div className="flex items-center gap-8">
          <button onClick={onLogin} className="text-sm text-ink-soft hover:text-ink transition-colors">
            Entrar
          </button>
          <button
            onClick={handleSkipQuiz}
            className="text-sm px-5 py-2.5 rounded-full bg-ink text-paper hover:bg-accent transition-colors"
          >
            Criar conta
          </button>
        </div>
      </nav>

      {/* HERO — tipografia editorial, muito espaço */}
      <section className="max-w-6xl mx-auto px-6 lg:px-8 pt-20 lg:pt-28 pb-24 lg:pb-32 min-h-[calc(100vh-96px)] flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-16 lg:gap-24 items-center w-full">
          <div className="animate-rise">
            <div className="flex items-center gap-4 mb-10">
              <span className="h-px w-10 bg-accent" />
              <span className="eyebrow">Menos aperto. Mais possibilidades.</span>
            </div>
            <h1 className="font-display text-6xl sm:text-7xl lg:text-[5.5rem] leading-[0.98] text-ink">
              Um bolso<br />
              <span className="italic text-accent">organizado.</span><br />
              Uma vida mais sua.
            </h1>
            <p className="mt-10 text-lg text-ink-soft leading-relaxed max-w-lg font-light">
              Controle seus gastos, entenda seu dinheiro e chegue mais perto dos seus sonhos — no seu ritmo, sem planilha complicada.
            </p>
            <div className="mt-12 flex flex-col sm:flex-row items-start gap-5">
              <button
                onClick={handleSkipQuiz}
                className="group inline-flex items-center gap-4 px-7 py-4 rounded-full bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
              >
                Começar agora
                <ArrowRight size={17} className="group-hover:translate-x-1 transition-transform" />
              </button>
              <button
                onClick={onLogin}
                className="text-sm text-ink-soft border-b border-line pb-1 hover:text-ink hover:border-ink transition-colors"
              >
                Ir para meu painel
              </button>
            </div>
          </div>

          {/* Quiz em card de papel */}
          <div className="animate-rise delay-2">
            <div className="bg-white border border-line rounded-sm p-2 lg:p-3">
              <div className="bg-paper-deep/50 rounded-sm p-6 lg:p-8 min-h-[540px] flex items-center justify-center">
                <QuizInline
                  currentQuestion={currentQuestion}
                  quizAnswers={quizAnswers}
                  quizCompleted={quizCompleted}
                  handleQuizAnswer={handleQuizAnswer}
                  handleSkipQuiz={handleSkipQuiz}
                />
              </div>
            </div>
            <p className="mt-5 text-xs text-ink-soft/70 text-center italic font-display text-lg">
              “Aclare suas contas em 3 perguntas.”
            </p>
          </div>
        </div>
      </section>

      {/* FEATURES — grade editorial numerada */}
      <section className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 py-24 lg:py-32">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-20">
            <div>
              <span className="eyebrow">O essencial, sem excesso</span>
              <h2 className="font-display text-5xl lg:text-6xl mt-6 leading-tight">
                Tudo o que seu<br /><span className="italic text-accent">bolso precisa.</span>
              </h2>
            </div>
            <p className="text-ink-soft max-w-sm font-light leading-relaxed">
              Quatro ferramentas simples para você entender, organizar e evoluir — sem planilha, sem complicação.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-line border border-line">
            <FeatureCard index="01" icon={<Wallet size={20} strokeWidth={1.4} />} title="Seu mês na palma da mão" description="Registre o que entra e o que sai em segundos e veja seu saldo sempre atualizado." />
            <FeatureCard index="02" icon={<TargetIcon size={20} strokeWidth={1.4} />} title="Sonhos com plano" description="Crie metas para a viagem, a reserva ou o novo começo e acompanhe cada passo." />
            <FeatureCard index="03" icon={<BarChart3 size={20} strokeWidth={1.4} />} title="Relatórios sem mistério" description="Descubra para onde vai seu dinheiro com gráficos claros por categoria." />
            <FeatureCard index="04" icon={<Shield size={20} strokeWidth={1.4} />} title="Só você vê seus dados" description="Sua conta é individual e seus registros ficam protegidos." />
          </div>
        </div>
      </section>

      {/* CTA — bloco de tinta */}
      <section className="max-w-6xl mx-auto px-6 lg:px-8 pb-24 lg:pb-32">
        <div className="bg-ink text-paper rounded-sm px-8 lg:px-16 py-16 lg:py-20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-10">
          <div className="max-w-xl">
            <span className="eyebrow text-paper/50">O primeiro passo</span>
            <h3 className="font-display text-4xl lg:text-5xl mt-6 leading-tight">
              Um pouco hoje.<br /><span className="italic text-[#a7d8b9]">Mais liberdade amanhã.</span>
            </h3>
            <p className="mt-6 text-paper/60 font-light">Crie sua conta e dê o primeiro passo.</p>
          </div>
          <button
            onClick={handleSkipQuiz}
            className="shrink-0 inline-flex items-center gap-3 px-8 py-4 rounded-full bg-paper text-ink text-sm font-medium hover:bg-white transition-colors"
          >
            Criar minha conta <ArrowRight size={17} />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 py-10 flex flex-col sm:flex-row justify-between items-center gap-4">
          <span className="font-display text-xl">meubolso<span className="text-accent">.</span></span>
          <span className="text-xs text-ink-soft tracking-wide">© 2026 Meu Bolso · Seu dinheiro. Suas escolhas.</span>
        </div>
      </footer>
    </div>
  );
}

/* ============================================================================
   QUIZ (substitui o quadrado da direita)
   ============================================================================ */

function QuizInline({
  currentQuestion,
  quizAnswers,
  quizCompleted,
  handleQuizAnswer,
  handleSkipQuiz,
}: {
  currentQuestion: number;
  quizAnswers: Record<number, string>;
  quizCompleted: boolean;
  handleQuizAnswer: (answerId: string) => void;
  handleSkipQuiz?: () => void;
}) {
  if (quizCompleted) {
    return (
      <div className="flex flex-col items-center justify-center text-center p-8">
        <div className="w-16 h-16 rounded-full border border-accent/30 flex items-center justify-center text-accent mb-6">
          <CheckCircle2 size={28} strokeWidth={1.3} />
        </div>
        <h3 className="font-display text-3xl mb-3">Quiz concluído</h3>
        <p className="text-ink-soft text-sm max-w-xs mx-auto font-light">
          Processando suas respostas… você será levado ao pagamento.
        </p>
      </div>
    );
  }

  const question = QUIZ_QUESTIONS[currentQuestion];
  const answered = quizAnswers[currentQuestion];

  return (
    <div className="w-full max-w-md">
      <div className="flex items-baseline justify-between mb-3">
        <span className="eyebrow">Descubra seu perfil</span>
        <span className="font-display text-2xl text-ink/30">
          0{currentQuestion + 1}<span className="text-base text-ink/20">/0{QUIZ_TOTAL_QUESTIONS}</span>
        </span>
      </div>
      <div className="h-px w-full bg-line mb-10">
        <div
          className="h-px bg-accent transition-all duration-500"
          style={{ width: `${((currentQuestion + 1) / QUIZ_TOTAL_QUESTIONS) * 100}%` }}
        />
      </div>

      <h3 className="font-display text-3xl lg:text-4xl leading-tight mb-8">
        {question.question}
      </h3>

      <div className="space-y-2.5">
        {question.options.map((opt) => {
          const isSelected = answered === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => handleQuizAnswer(opt.id)}
              className={`group w-full text-left px-5 py-4 rounded-sm border transition-all duration-200 flex items-center gap-4 ${
                isSelected
                  ? "border-accent bg-accent-pale"
                  : "border-line bg-white hover:border-accent/50"
              }`}
            >
              <span className={`w-6 h-6 shrink-0 rounded-full border flex items-center justify-center transition-colors ${
                isSelected ? "border-accent bg-accent text-white" : "border-line group-hover:border-accent/50"
              }`}>
                {isSelected && <CheckCircle2 size={13} />}
              </span>
              <span className={`text-sm leading-snug ${isSelected ? "text-ink" : "text-ink-soft"}`}>
                {opt.text}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-10 pt-6 border-t border-line flex items-center justify-between gap-4">
        {answered && currentQuestion < QUIZ_TOTAL_QUESTIONS - 1 ? (
          <button
            onClick={() => handleQuizAnswer(answered)}
            className="text-xs text-accent font-medium inline-flex items-center gap-1 hover:gap-2 transition-all"
          >
            Próxima pergunta <ChevronRight size={14} />
          </button>
        ) : (
          <span className="text-xs text-ink-soft/60">Ou pule e vá direto ao pagamento</span>
        )}
        {handleSkipQuiz && (
          <button
            onClick={handleSkipQuiz}
            className="text-xs px-4 py-2.5 rounded-full border border-ink/20 text-ink hover:bg-ink hover:text-paper transition-colors"
          >
            Começar Agora
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   FEATURE CARD
   ============================================================================ */

function FeatureCard({
  index,
  icon,
  title,
  description,
}: {
  index: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-paper p-8 lg:p-10 group hover:bg-white transition-colors duration-300 min-h-[280px] flex flex-col">
      <div className="flex items-start justify-between mb-14">
        <span className="text-accent/60">{icon}</span>
        <span className="font-display text-2xl text-ink/20">{index}</span>
      </div>
      <div className="mt-auto">
        <h4 className="font-display text-2xl leading-tight mb-4">{title}</h4>
        <p className="text-sm text-ink-soft leading-relaxed font-light">{description}</p>
      </div>
    </div>
  );
}

/* ============================================================================
   CHECKOUT VIEW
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
  sdkReady: boolean;
  onPixPayment: () => void;
  onCardPayment: (cardToken: string, antifraudReference: string) => void;
}) {
  const [card, setCard] = useState({
    holderName: "",
    cardNumber: "",
    expMonth: "",
    expYear: "",
    cvv: "",
  });
  const [cardError, setCardError] = useState<string | null>(null);
  const sdkRef = useRef<any>(null);

  // Inicializa o SDK da CAKTO no browser
  useEffect(() => {
    if (!sdkReady) return;
    const Cakto = (window as any).Cakto;
    if (!Cakto?.CaktoSDK) return;

    const clientId = process.env.NEXT_PUBLIC_CAKTO_CLIENT_ID;
    if (!clientId) return;

    sdkRef.current = new Cakto.CaktoSDK({ client_id: clientId });
    sdkRef.current.initAntifraud().catch(() => {});
  }, [sdkReady]);

  const handleCardSubmit = async () => {
    setCardError(null);
    const sdk = sdkRef.current;

    if (!sdk) {
      setCardError(
        "SDK da CAKTO não carregado. Verifique NEXT_PUBLIC_CAKTO_CLIENT_ID."
      );
      return;
    }
    if (!card.cardNumber || !card.cvv || !card.expMonth || !card.expYear) {
      setCardError("Preencha os dados do cartão.");
      return;
    }

    try {
      const digits = card.cardNumber.replace(/\D/g, "");
      const { cardToken } = await sdk.createToken({
        holderName: card.holderName || customerInfo.name || undefined,
        cardNumber: digits,
        cvv: card.cvv,
        expMonth: card.expMonth,
        expYear: card.expYear,
      });

      await sdk.completeAntifraudProfile().catch(() => {});
      const reference = sdk.getAntifraudReference?.() || `mb_${Date.now()}`;

      sdk.cleanupAntifraud?.();
      onCardPayment(cardToken, reference);
    } catch (err: any) {
      setCardError(
        err?.message || "Não foi possível tokenizar o cartão. Confira os dados."
      );
    }
  };

  const methods = [
    { id: "pix" as const, label: "Pix", icon: "⚡" },
    { id: "card" as const, label: "Cartão de crédito", icon: "💳" },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <header className="bg-white border-b border-line px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-white text-sm font-bold">
              <Wallet size={18} />
            </div>
            <span className="font-display text-2xl text-ink">meubolso<span className="text-accent">.</span></span>
          </div>
          <a href="/" className="text-sm text-accent hover:underline">
            ← Voltar
          </a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto py-10 px-8 w-full">
        <div className="text-center mb-10">
          <h1 className="font-display text-4xl lg:text-5xl text-ink mb-4">
            Processar pagamento
          </h1>
          <p className="font-display italic text-6xl lg:text-7xl text-accent tracking-tight">
            {formatCurrency(value)}
          </p>
          <p className="text-ink-soft mt-2">Pagamento único via CAKTO</p>
        </div>

        {error && (
          <div className="mb-8 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-sm flex items-center gap-3">
            <XCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* Abas de métodos */}
        <div className="flex gap-2 mb-8 bg-white rounded-sm p-2 border border-line ">
          {methods.map((m) => (
            <button
              key={m.id}
              onClick={() => onSelectMethod(m.id)}
              className={`flex-1 py-3 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                paymentMethod === m.id
                  ? "bg-accent text-white "
                  : "text-ink-soft hover:bg-accent-pale"
              }`}
            >
              <span className="mr-1">{m.icon}</span> {m.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-sm p-8 lg:p-10 border border-line ">
          {/* Dados opcionais do cliente */}
          <details className="mb-8 group">
            <summary className="cursor-pointer text-sm font-medium text-accent list-none flex items-center justify-between">
              Seus dados (opcional)
              <span className="text-xs text-ink-soft/60 group-open:hidden">Preencher</span>
            </summary>
            <p className="text-xs text-ink-soft/60 mt-2 mb-4">
              Nada é obrigatório. Se deixar em branco, geramos os dados automaticamente.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <input
                placeholder="Nome (opcional)"
                value={customerInfo.name}
                onChange={(e) => onCustomerChange({ ...customerInfo, name: e.target.value })}
                className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                placeholder="E-mail (opcional)"
                value={customerInfo.email}
                onChange={(e) => onCustomerChange({ ...customerInfo, email: e.target.value })}
                className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                placeholder="CPF (opcional)"
                value={customerInfo.docNumber}
                onChange={(e) => onCustomerChange({ ...customerInfo, docNumber: e.target.value })}
                className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                placeholder="Telefone (opcional)"
                value={customerInfo.phone}
                onChange={(e) => onCustomerChange({ ...customerInfo, phone: e.target.value })}
                className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
              />
            </div>
          </details>

          {/* PIX */}
          {paymentMethod === "pix" && (
            <div>
              <h3 className="text-lg font-bold text-ink mb-2 flex items-center gap-2">
                ⚡ Pagar com Pix
              </h3>
              <p className="text-sm text-ink-soft mb-6">
                Geramos um QR Code. Escaneie no app do seu banco ou copie o código.
              </p>

              {pixData ? (
                <div className="text-center">
                  <div className="inline-block p-4 bg-white border border-line rounded-sm mb-4">
                    {pixData.qrCode ? (
                      <QRCodeSVG
                        value={pixData.qrCode}
                        size={192}
                        bgColor="#ffffff"
                        fgColor="#047857"
                        level="M"
                      />
                    ) : (
                      <div className="w-48 h-48 flex items-center justify-center text-4xl">
                        🐷
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-ink-soft mb-3 break-all px-4">
                    {pixData.qrCode}
                  </p>
                  <button
                    onClick={() => navigator.clipboard.writeText(pixData.qrCode)}
                    className="px-5 py-2.5 rounded-lg border border-[#047857] text-accent text-sm font-medium hover:bg-accent-pale"
                  >
                    Copiar código Pix
                  </button>
                  <div className="mt-6 flex items-center justify-center gap-2 text-sm text-accent">
                    <span className="w-2 h-2 bg-accent rounded-full animate-pulse" />
                    Aguardando pagamento…
                  </div>
                </div>
              ) : (
                <button
                  onClick={onPixPayment}
                  disabled={isProcessing}
                  className="w-full py-4 rounded-sm bg-accent hover:bg-accent-hover disabled:opacity-60 text-white font-bold transition-colors shadow-lg shadow-[#047857]/20"
                >
                  {isProcessing ? "Gerando Pix…" : `Gerar Pix — ${formatCurrency(value)}`}
                </button>
              )}
            </div>
          )}

          {/* CARTÃO */}
          {paymentMethod === "card" && (
            <div>
              <h3 className="text-lg font-bold text-ink mb-2 flex items-center gap-2">
                💳 Cartão de crédito
              </h3>
              <p className="text-sm text-ink-soft mb-6">
                Seus dados são tokenizados pelo SDK da CAKTO e nunca trafegam pelo nosso servidor.
              </p>

              <div className="space-y-4">
                <input
                  placeholder="Nome impresso no cartão"
                  value={card.holderName}
                  onChange={(e) => setCard({ ...card, holderName: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
                />
                <input
                  placeholder="Número do cartão"
                  inputMode="numeric"
                  value={card.cardNumber}
                  onChange={(e) => setCard({ ...card, cardNumber: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    placeholder="Mês"
                    inputMode="numeric"
                    maxLength={2}
                    value={card.expMonth}
                    onChange={(e) => setCard({ ...card, expMonth: e.target.value })}
                    className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
                  />
                  <input
                    placeholder="Ano"
                    inputMode="numeric"
                    maxLength={4}
                    value={card.expYear}
                    onChange={(e) => setCard({ ...card, expYear: e.target.value })}
                    className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
                  />
                  <input
                    placeholder="CVV"
                    inputMode="numeric"
                    maxLength={4}
                    value={card.cvv}
                    onChange={(e) => setCard({ ...card, cvv: e.target.value })}
                    className="px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-ink-soft mb-2">Parcelas</label>
                  <select
                    value={installments}
                    onChange={(e) => onInstallmentsChange(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-lg bg-paper border border-line text-sm focus:outline-none focus:border-[#047857]"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}x de {formatCurrency(value / n)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {cardError && (
                <p className="mt-4 text-sm text-red-600">{cardError}</p>
              )}

              <button
                onClick={handleCardSubmit}
                disabled={isProcessing}
                className="w-full mt-8 py-4 rounded-sm bg-accent hover:bg-accent-hover disabled:opacity-60 text-white font-bold transition-colors shadow-lg shadow-[#047857]/20 flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Processando via CAKTO…
                  </>
                ) : (
                  <>
                    <CreditCard size={20} />
                    Pagar {formatCurrency(value)}
                  </>
                )}
              </button>
            </div>
          )}

          <div className="mt-8 text-center text-xs text-ink-soft/60">
            Pagamento processado de forma segura pela CAKTO. Sem cobranças adicionais.
          </div>
        </div>

        <div className="mt-10 text-center text-xs text-ink-soft/60">
          Valor fixo: {formatCurrency(value)} • Pagamento único • Acesso imediato após aprovação
        </div>
      </main>
    </div>
  );
}

/* ============================================================================
   PASSWORD VIEW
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
  return (
    <div className="min-h-screen bg-paper text-ink flex items-center justify-center p-8">
      <div className="max-w-md w-full bg-white rounded-sm p-8 lg:p-12 border border-line  text-center">
        <div className="w-16 h-16 rounded-full bg-[#10b981]/20 flex items-center justify-center text-[#10b981] mx-auto mb-6">
          <CheckCircle2 size={40} />
        </div>

        <h2 className="font-display text-4xl text-ink mb-2">Pagamento aprovado</h2>
        <p className="text-ink-soft text-sm mb-8">
          Sua senha de acesso foi gerada com sucesso.
        </p>

        <div className="mb-8">
          <p className="text-xs font-medium text-ink-soft/60 uppercase tracking-wider mb-3">
            Sua senha de login
          </p>
          <div className="flex items-center justify-between px-4 py-4 rounded-lg bg-paper border border-line">
            <span className="text-2xl font-bold text-ink letter-wider">{password}</span>
            <button
              onClick={onCopy}
              className="text-accent text-sm font-medium hover:text-[#065f46] transition-colors"
            >
              Copiar
            </button>
          </div>
        </div>

        <p className="text-sm text-ink-soft mb-8">
          Guarde esta senha. Ela será seu único login para acessar o Meu Bolso.
        </p>

        <button
          onClick={onLogin}
          className="w-full py-4 px-6 rounded-sm bg-accent hover:bg-accent-hover text-white font-bold text-lg transition-colors shadow-lg shadow-[#047857]/20"
        >
          Entrar na Minha Conta
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   LOGIN VIEW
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
  onPasswordChange: (value: string) => void;
}) {
  return (
    <div className="min-h-screen bg-paper text-ink flex items-center justify-center p-8">
      <div className="max-w-md w-full bg-white rounded-sm p-8 lg:p-12 border border-line ">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-white text-sm font-bold">
            <Wallet size={18} />
          </div>
          <span className="text-xl font-bold text-accent">meubolso.</span>
        </div>

        <h2 className="font-display text-4xl text-ink mb-2">Entrar na minha conta</h2>
        <p className="text-ink-soft text-sm mb-8">
          Digite sua senha de acesso gerada no pagamento.
        </p>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-sm flex items-center gap-3">
            <XCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={onLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-ink-soft mb-2 uppercase tracking-wider">
              Senha de acesso
            </label>
            <input
              type="password"
              placeholder="A7B3C4D5"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              className="w-full px-4 py-4 rounded-lg bg-paper border border-line text-ink text-lg focus:outline-none focus:border-[#047857] transition-colors"
            />
          </div>

          <button
            type="submit"
            className="w-full py-4 px-6 rounded-sm bg-accent hover:bg-accent-hover text-white font-bold text-lg transition-colors shadow-lg shadow-[#047857]/20"
          >
            Entrar na Minha Conta
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-line text-center">
          <p className="text-sm text-ink-soft mb-3">
            Não tem uma senha?{" "}
            <button
              onClick={onReset}
              className="text-accent font-medium hover:underline"
            >
              Voltar ao início e gerar uma
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   DASHBOARD VIEW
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
    <div className="min-h-screen bg-paper text-ink">
      <header className="bg-white border-b border-line sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-white text-sm font-bold">
              <Wallet size={18} />
            </div>
            <span className="font-display text-2xl text-ink">meubolso<span className="text-accent">.</span></span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-ink-soft hidden sm:block">
              Bem-vindo, {profile ?? "Usuário"}
            </span>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-line text-sm text-ink-soft hover:text-accent hover:border-[#047857] transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-8 py-12">
        <div className="mb-12">
          <h1 className="font-display text-5xl text-ink mb-3">
            Olá, <span className="italic text-accent">{profile ? profile : "usuário"}</span>.
          </h1>
          <p className="text-ink-soft">
            Aqui está o resumo das suas finanças. Controle seus gastos, dívidas e metas em um só lugar.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white rounded-sm p-6 border border-line ">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-ink-soft/60 uppercase tracking-wider">Saldo Disponível</p>
                <p className="text-2xl font-bold text-ink mt-1">R$ 0,00</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#10b981]/20 flex items-center justify-center text-[#10b981]">
                <DollarSign size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-sm p-6 border border-line ">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-ink-soft/60 uppercase tracking-wider">Gastos do Mês</p>
                <p className="text-2xl font-bold text-ink mt-1">{formatCurrency(totalExpenses)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#ef4444]/20 flex items-center justify-center text-[#ef4444]">
                <BarChart3 size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-sm p-6 border border-line ">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-ink-soft/60 uppercase tracking-wider">Dívidas Ativas</p>
                <p className="text-2xl font-bold text-ink mt-1">{formatCurrency(totalDebts)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#f59e0b]/20 flex items-center justify-center text-[#f59e0b]">
                <CreditCard size={24} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
          <div className="lg:col-span-2 bg-white rounded-sm p-6 border border-line ">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-bold text-ink">Gastos do Mês</h3>
              <button
                onClick={onAddExpense}
                className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-xs text-white font-medium rounded-md"
              >
                <Plus size={16} /> Adicionar Despesa
              </button>
            </div>
            <div className="h-80 bg-paper rounded-lg border border-line p-4">
              <div className="flex items-center justify-center h-full text-ink-soft/60 text-sm">
                Gráfico de gastos mensais (BarChart3) - dados serão exibidos aqui após adicionar despesas
              </div>
            </div>
            <div className="mt-8 space-y-4">
              <h4 className="text-sm font-medium text-ink-soft/60 uppercase tracking-wider">Últimas Despesas</h4>
              {expenses.length > 0 ? (
                expenses.slice(0, 5).map((e) => (
                  <div key={e.id} className="flex items-center justify-between py-4 border-b border-slate-100 text-sm last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#f1f5f9] flex items-center justify-center text-xs text-ink-soft/60">
                        {e.category?.[0]?.toUpperCase() ?? "?"}
                      </div>
                      <span className="text-slate-700">{e.description}</span>
                    </div>
                    <span className="text-[#ef4444] font-medium">- {formatCurrency(e.value)}</span>
                  </div>
                ))
              ) : (
                <p className="text-ink-soft text-sm text-center py-8">Nenhuma despesa cadastrada</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-sm p-6 border border-line ">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-bold text-ink">Dívidas</h3>
              <button
                onClick={onAddDebt}
                className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-xs text-white font-medium rounded-md"
              >
                <Plus size={16} /> Registrar Dívida
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between py-4 border-b border-slate-100 text-sm last:border-0">
                <span className="text-slate-700">Total devido</span>
                <span className="text-[#ef4444] font-medium">{formatCurrency(totalDebts)}</span>
              </div>
              {debts.length > 0 ? (
                debts.slice(0, 5).map((d) => (
                  <div key={d.id} className="py-4 border-b border-slate-100 text-sm last:border-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700">{d.name}</span>
                      <span className="text-ink-soft/60">{d.due_date}</span>
                    </div>
                    <span className="text-[#ef4444] font-medium">{formatCurrency(d.total_value)}</span>
                  </div>
                ))
              ) : (
                <p className="text-ink-soft text-sm text-center py-8">Nenhuma dívida cadastrada</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-sm p-6 border border-line  mb-12">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-bold text-ink">Metas e Poupança</h3>
            <button
              onClick={onAddGoal}
              className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-xs text-white font-medium rounded-md"
            >
              <Plus size={16} /> Nova Meta
            </button>
          </div>
          <div className="space-y-6">
            {goals.length > 0 ? (
              goals.map((g) => {
                const progress = Math.min((g.current_value / g.target_value) * 100, 100);
                return (
                  <div key={g.id} className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-700">{g.title}</span>
                      <span className="text-ink-soft">{formatCurrency(g.current_value)} / {formatCurrency(g.target_value)}</span>
                    </div>
                    <div className="w-full h-2 bg-[#e2e8f0] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    {progress >= 100 && (
                      <div className="flex items-center gap-2 text-xs text-[#10b981]">
                        <CheckCircle2 size={14} />
                        <span className="font-medium">Meta alcançada! 🎉</span>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-ink-soft text-sm text-center py-12">
                Nenhuma meta cadastrada. Crie sua primeira meta de economia!
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-sm p-6 border border-line ">
            <h3 className="text-lg font-bold text-ink mb-6">Ingressos vs Egressos</h3>
            <div className="h-64 bg-paper rounded-lg border border-line flex items-center justify-center text-ink-soft/60 text-sm">
              Gráfico de pizza: onde seu dinheiro está indo
            </div>
          </div>
          <div className="bg-white rounded-sm p-6 border border-line ">
            <h3 className="text-lg font-bold text-ink mb-6">Resumo</h3>
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-ink-soft">Gastos este mês</span>
                <span className="text-slate-700">{formatCurrency(totalExpenses)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-ink-soft">Dívidas ativas</span>
                <span className="text-slate-700">{debts.length} itens</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-ink-soft">Metas em andamento</span>
                <span className="text-slate-700">{goals.length} itens</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
