"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "card" | "wallet">("pix");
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

  /** Carteiras digitais: redireciona para o checkout hospedado da CAKTO. */
  const handleWalletPayment = () => {
    const offerId = process.env.NEXT_PUBLIC_CAKTO_OFFER_ID;
    if (!offerId) {
      setPaymentError("Checkout de carteiras não configurado.");
      return;
    }
    const callback = crypto.randomUUID();
    sessionStorage.setItem("meu_bolso_callback", callback);
    window.location.href = `https://pay.cakto.com.br/${offerId}?callback=${callback}`;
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
        onWalletPayment={handleWalletPayment}
      />
    );
  }

  if (view === "password") {
    return <PasswordView password={generatedPassword!} onCopy={handleCopyPassword} onLogin={handleAutoLogin} />;
  }

  if (view === "login") {
    return <LoginView onLogin={handleLogin} error={loginError} onReset={() => setView("landing")} />;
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
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-8 py-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#10b981] flex items-center justify-center text-white text-sm font-bold">
            <Wallet size={18} />
          </div>
          <span className="text-xl font-bold tracking-tight text-[#047857]">meubolso.</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onLogin}
            className="text-sm text-[#047857] font-medium hover:underline"
          >
            Entrar
          </button>
          <button
            onClick={handleSkipQuiz}
            className="px-5 py-2.5 bg-[#047857] text-white text-sm font-medium rounded-md hover:bg-[#065f46] transition-colors"
          >
            Criar conta
          </button>
        </div>
      </nav>

      {/* Hero Section (topo da página - visível sem scroll) */}
      <section className="relative px-8 py-20 max-w-7xl mx-auto min-h-[calc(100vh-88px)] flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center w-full">
          {/* Lado esquerdo - texto */}
          <div className="space-y-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
              Menos aperto. Mais possibilidades.
            </span>
            <h1 className="text-5xl lg:text-6xl font-bold leading-tight text-slate-900">
              Um bolso organizado.<br />
              Uma vida mais sua.
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-lg">
              Controle seus gastos, entenda seu dinheiro e chegue mais perto dos
              seus sonhos — no seu ritmo, sem planilha complicada.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={handleSkipQuiz}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-[#047857] text-white text-sm font-medium rounded-md hover:bg-[#065f46] transition-colors"
              >
                Começar agora <ArrowRight size={18} />
              </button>
              <button
                onClick={onLogin}
                className="px-6 py-3 bg-white text-slate-700 text-sm font-medium rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Ir para meu painel
              </button>
            </div>
          </div>

          {/* Lado direito - QUIZ (substitui o quadrado com porquinho) */}
          <div className="bg-[#d1f2e4] rounded-3xl p-6 lg:p-10 shadow-sm min-h-[520px] flex items-center justify-center">
            <QuizInline
              currentQuestion={currentQuestion}
              quizAnswers={quizAnswers}
              quizCompleted={quizCompleted}
              handleQuizAnswer={handleQuizAnswer}
              handleSkipQuiz={handleSkipQuiz}
            />
          </div>
        </div>
      </section>

      {/* Seção abaixo - requer scroll */}
      <section className="px-8 py-20 max-w-7xl mx-auto">
        <h2 className="text-3xl font-bold text-slate-900 mb-16">
          Tudo o que seu bolso precisa
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <FeatureCard
            icon={<Wallet className="text-[#10b981]" />}
            title="Seu mês na palma da mão"
            description="Registre o que entra e o que sai em segundos e veja seu saldo sempre atualizado."
          />
          <FeatureCard
            icon={<TargetIcon className="text-[#10b981]" />}
            title="Sonhos com plano"
            description="Crie metas para a viagem, a reserva ou o novo começo e acompanhe cada passo."
          />
          <FeatureCard
            icon={<BarChart3 className="text-[#10b981]" />}
            title="Relatórios sem mistério"
            description="Descubra para onde vai seu dinheiro com gráficos claros por categoria."
          />
          <FeatureCard
            icon={<Shield className="text-[#10b981]" />}
            title="Só você vê seus dados"
            description="Sua conta é individual e seus registros ficam protegidos."
          />
        </div>
      </section>

      {/* CTA Banner */}
      <section className="px-8 py-16 max-w-7xl mx-auto">
        <div className="bg-[#047857] rounded-2xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl font-bold text-white mb-2">
              Um pouco hoje. Mais liberdade amanhã.
            </h3>
            <p className="text-[#ccfbf1] text-sm">
              Crie sua conta e dê o primeiro passo.
            </p>
          </div>
          <button
            onClick={handleSkipQuiz}
            className="px-6 py-3 bg-[#ccfbf1] text-[#047857] text-sm font-medium rounded-md hover:bg-[#a7f3d0] transition-colors"
          >
            Criar minha conta
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-8 py-12 max-w-7xl mx-auto flex justify-between items-center border-t border-slate-200">
        <span className="text-xs text-slate-400">© 2026 Meu Bolso</span>
        <span className="text-xs text-slate-400">Seu dinheiro. Suas escolhas.</span>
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
        <div className="w-16 h-16 rounded-full bg-[#10b981]/20 flex items-center justify-center text-[#10b981] mb-4">
          <CheckCircle2 size={32} />
        </div>
        <h3 className="text-xl font-bold text-slate-900 mb-2">Quiz concluído!</h3>
        <p className="text-slate-600 text-sm max-w-xs mx-auto">
          Processando suas respostas… você será levado ao pagamento.
        </p>
      </div>
    );
  }

  const question = QUIZ_QUESTIONS[currentQuestion];
  const answered = quizAnswers[currentQuestion];

  return (
    <div className="bg-white rounded-2xl p-6 lg:p-8 border border-slate-200 shadow-sm w-full max-w-md">
      <div className="mb-6 text-center">
        <h3 className="text-xl font-bold text-slate-900">Descubra seu perfil</h3>
        <p className="text-xs text-slate-500 mt-1">Responda 3 perguntas rápidas</p>
      </div>
      <div className="mb-6">
        <div className="flex justify-between text-xs text-[#64748b] mb-2 font-medium">
          <span>Pergunta {currentQuestion + 1} de {QUIZ_TOTAL_QUESTIONS}</span>
          <span>{Math.round(((currentQuestion + 1) / QUIZ_TOTAL_QUESTIONS) * 100)}%</span>
        </div>
        <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#047857] transition-all duration-300"
            style={{ width: `${((currentQuestion + 1) / QUIZ_TOTAL_QUESTIONS) * 100}%` }}
          />
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-bold text-slate-900 leading-tight">{question.question}</h3>
      </div>

      <div className="space-y-3">
        {question.options.map((opt) => {
          const isSelected = answered === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => handleQuizAnswer(opt.id)}
              className={`w-full text-left px-5 py-4 rounded-lg border transition-all duration-200 flex items-center justify-between ${
                isSelected
                  ? "bg-[#f0fdfa] border-[#10b981] text-[#047857] shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                  : "bg-white border-slate-200 text-slate-600 hover:border-[#047857] hover:text-[#047857] hover:bg-[#f0fdfa]"
              }`}
            >
              <span className="font-medium">{opt.text}</span>
              {isSelected && <CheckCircle2 size={18} className="text-[#047857]" />}
            </button>
          );
        })}
      </div>

      <div className="mt-6 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
        {answered && currentQuestion < QUIZ_TOTAL_QUESTIONS - 1 ? (
          <button
            onClick={() => handleQuizAnswer(answered)}
            className="text-xs text-[#047857] font-medium hover:underline flex items-center gap-1"
          >
            Próxima pergunta <ChevronRight size={14} />
          </button>
        ) : (
          <span className="text-xs text-slate-400">Pule e vá direto ao pagamento</span>
        )}
        {handleSkipQuiz && (
          <button
            onClick={handleSkipQuiz}
            className="px-4 py-2 bg-[#047857] text-white text-xs font-medium rounded-md hover:bg-[#065f46] transition-colors"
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
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
      <div className="w-10 h-10 rounded-lg bg-[#f0fdfa] flex items-center justify-center text-[#10b981] mb-4">
        {icon}
      </div>
      <h4 className="text-base font-bold text-slate-900 mb-2">{title}</h4>
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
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
  onWalletPayment,
}: {
  value: number;
  isProcessing: boolean;
  error: string | null;
  paymentMethod: "pix" | "card" | "wallet";
  onSelectMethod: (m: "pix" | "card" | "wallet") => void;
  customerInfo: { name: string; email: string; docNumber: string; phone: string };
  onCustomerChange: (c: { name: string; email: string; docNumber: string; phone: string }) => void;
  pixData: { orderId: string; qrCode: string; expirationDate: string | null } | null;
  installments: number;
  onInstallmentsChange: (n: number) => void;
  sdkReady: boolean;
  onPixPayment: () => void;
  onCardPayment: (cardToken: string, antifraudReference: string) => void;
  onWalletPayment: () => void;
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
    { id: "wallet" as const, label: "Carteiras digitais", icon: "📱" },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#047857] flex items-center justify-center text-white text-sm font-bold">
              <Wallet size={18} />
            </div>
            <span className="text-lg font-bold text-[#047857]">meubolso.</span>
          </div>
          <a href="/" className="text-sm text-[#047857] hover:underline">
            ← Voltar
          </a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto py-10 px-8 w-full">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-slate-900 mb-4">
            Processar Pagamento
          </h1>
          <p className="text-5xl font-extrabold text-[#047857] tracking-tight">
            {formatCurrency(value)}
          </p>
          <p className="text-slate-600 mt-2">Pagamento único via CAKTO</p>
        </div>

        {error && (
          <div className="mb-8 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-sm flex items-center gap-3">
            <XCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* Abas de métodos */}
        <div className="flex gap-2 mb-8 bg-white rounded-xl p-2 border border-slate-200 shadow-sm">
          {methods.map((m) => (
            <button
              key={m.id}
              onClick={() => onSelectMethod(m.id)}
              className={`flex-1 py-3 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                paymentMethod === m.id
                  ? "bg-[#047857] text-white shadow-sm"
                  : "text-slate-600 hover:bg-[#f0fdfa]"
              }`}
            >
              <span className="mr-1">{m.icon}</span> {m.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl p-8 lg:p-10 border border-slate-200 shadow-sm">
          {/* Dados opcionais do cliente */}
          <details className="mb-8 group">
            <summary className="cursor-pointer text-sm font-medium text-[#047857] list-none flex items-center justify-between">
              Seus dados (opcional)
              <span className="text-xs text-slate-400 group-open:hidden">Preencher</span>
            </summary>
            <p className="text-xs text-slate-400 mt-2 mb-4">
              Nada é obrigatório. Se deixar em branco, geramos os dados automaticamente.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <input
                placeholder="Nome (opcional)"
                value={customerInfo.name}
                onChange={(e) => onCustomerChange({ ...customerInfo, name: e.target.value })}
                className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                placeholder="E-mail (opcional)"
                value={customerInfo.email}
                onChange={(e) => onCustomerChange({ ...customerInfo, email: e.target.value })}
                className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                placeholder="CPF (opcional)"
                value={customerInfo.docNumber}
                onChange={(e) => onCustomerChange({ ...customerInfo, docNumber: e.target.value })}
                className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                placeholder="Telefone (opcional)"
                value={customerInfo.phone}
                onChange={(e) => onCustomerChange({ ...customerInfo, phone: e.target.value })}
                className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
              />
            </div>
          </details>

          {/* PIX */}
          {paymentMethod === "pix" && (
            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                ⚡ Pagar com Pix
              </h3>
              <p className="text-sm text-slate-600 mb-6">
                Geramos um QR Code. Escaneie no app do seu banco ou copie o código.
              </p>

              {pixData ? (
                <div className="text-center">
                  <div className="inline-block p-4 bg-white border border-slate-200 rounded-xl mb-4">
                    <div className="w-48 h-48 mx-auto bg-[#f0fdfa] rounded-lg flex items-center justify-center text-4xl">
                      🐷
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mb-3 break-all px-4">
                    {pixData.qrCode}
                  </p>
                  <button
                    onClick={() => navigator.clipboard.writeText(pixData.qrCode)}
                    className="px-5 py-2.5 rounded-lg border border-[#047857] text-[#047857] text-sm font-medium hover:bg-[#f0fdfa]"
                  >
                    Copiar código Pix
                  </button>
                  <div className="mt-6 flex items-center justify-center gap-2 text-sm text-[#047857]">
                    <span className="w-2 h-2 bg-[#047857] rounded-full animate-pulse" />
                    Aguardando pagamento…
                  </div>
                </div>
              ) : (
                <button
                  onClick={onPixPayment}
                  disabled={isProcessing}
                  className="w-full py-4 rounded-xl bg-[#047857] hover:bg-[#065f46] disabled:opacity-60 text-white font-bold transition-colors shadow-lg shadow-[#047857]/20"
                >
                  {isProcessing ? "Gerando Pix…" : `Gerar Pix — ${formatCurrency(value)}`}
                </button>
              )}
            </div>
          )}

          {/* CARTÃO */}
          {paymentMethod === "card" && (
            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                💳 Cartão de crédito
              </h3>
              <p className="text-sm text-slate-600 mb-6">
                Seus dados são tokenizados pelo SDK da CAKTO e nunca trafegam pelo nosso servidor.
              </p>

              <div className="space-y-4">
                <input
                  placeholder="Nome impresso no cartão"
                  value={card.holderName}
                  onChange={(e) => setCard({ ...card, holderName: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                />
                <input
                  placeholder="Número do cartão"
                  inputMode="numeric"
                  value={card.cardNumber}
                  onChange={(e) => setCard({ ...card, cardNumber: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    placeholder="Mês"
                    inputMode="numeric"
                    maxLength={2}
                    value={card.expMonth}
                    onChange={(e) => setCard({ ...card, expMonth: e.target.value })}
                    className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                  />
                  <input
                    placeholder="Ano"
                    inputMode="numeric"
                    maxLength={4}
                    value={card.expYear}
                    onChange={(e) => setCard({ ...card, expYear: e.target.value })}
                    className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                  />
                  <input
                    placeholder="CVV"
                    inputMode="numeric"
                    maxLength={4}
                    value={card.cvv}
                    onChange={(e) => setCard({ ...card, cvv: e.target.value })}
                    className="px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-2">Parcelas</label>
                  <select
                    value={installments}
                    onChange={(e) => onInstallmentsChange(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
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
                className="w-full mt-8 py-4 rounded-xl bg-[#047857] hover:bg-[#065f46] disabled:opacity-60 text-white font-bold transition-colors shadow-lg shadow-[#047857]/20 flex items-center justify-center gap-2"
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

          {/* CARTEIRAS DIGITAIS */}
          {paymentMethod === "wallet" && (
            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                📱 Carteiras digitais
              </h3>
              <p className="text-sm text-slate-600 mb-6">
                Você será direcionado para o checkout seguro da CAKTO, onde pode
                escolher Apple Pay, Google Pay, PicPay, PayPal, Mercado Pago e
                outras carteiras disponíveis na sua conta.
              </p>

              <div className="rounded-xl bg-[#f0fdfa] border border-[#a7f3d0] p-5 mb-6 text-sm text-[#047857]">
                Após o pagamento, você volta automaticamente para receber sua senha de acesso.
              </div>

              <button
                onClick={onWalletPayment}
                className="w-full py-4 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white font-bold transition-colors shadow-lg shadow-[#047857]/20"
              >
                Ir para o checkout CAKTO
              </button>
            </div>
          )}

          <div className="mt-8 text-center text-xs text-slate-400">
            Pagamento processado de forma segura pela CAKTO. Sem cobranças adicionais.
          </div>
        </div>

        <div className="mt-10 text-center text-xs text-slate-400">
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
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex items-center justify-center p-8">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 lg:p-12 border border-slate-200 shadow-sm text-center">
        <div className="w-16 h-16 rounded-full bg-[#10b981]/20 flex items-center justify-center text-[#10b981] mx-auto mb-6">
          <CheckCircle2 size={40} />
        </div>

        <h2 className="text-2xl font-bold text-slate-900 mb-2">Pagamento Aprovado ✅</h2>
        <p className="text-slate-600 text-sm mb-8">
          Sua senha de acesso foi gerada com sucesso.
        </p>

        <div className="mb-8">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Sua senha de login
          </p>
          <div className="flex items-center justify-between px-4 py-4 rounded-lg bg-[#f8fafc] border border-slate-200">
            <span className="text-2xl font-bold text-slate-900 letter-wider">{password}</span>
            <button
              onClick={onCopy}
              className="text-[#047857] text-sm font-medium hover:text-[#065f46] transition-colors"
            >
              Copiar
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600 mb-8">
          Guarde esta senha. Ela será seu único login para acessar o Meu Bolso.
        </p>

        <button
          onClick={onLogin}
          className="w-full py-4 px-6 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white font-bold text-lg transition-colors shadow-lg shadow-[#047857]/20"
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
}: {
  onLogin: (e: React.FormEvent) => void;
  error: string | null;
  onReset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex items-center justify-center p-8">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 lg:p-12 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-full bg-[#047857] flex items-center justify-center text-white text-sm font-bold">
            <Wallet size={18} />
          </div>
          <span className="text-xl font-bold text-[#047857]">meubolso.</span>
        </div>

        <h2 className="text-2xl font-bold text-slate-900 mb-2">Entrar na Minha Conta</h2>
        <p className="text-slate-600 text-sm mb-8">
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
            <label className="block text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">
              Senha de acesso
            </label>
            <input
              type="password"
              placeholder="A7B3C4D5"
              className="w-full px-4 py-4 rounded-lg bg-[#f8fafc] border border-slate-200 text-slate-900 text-lg focus:outline-none focus:border-[#047857] transition-colors"
            />
          </div>

          <button
            type="submit"
            className="w-full py-4 px-6 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white font-bold text-lg transition-colors shadow-lg shadow-[#047857]/20"
          >
            Entrar na Minha Conta
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-200 text-center">
          <p className="text-sm text-slate-600 mb-3">
            Não tem uma senha?{" "}
            <button
              onClick={onReset}
              className="text-[#047857] font-medium hover:underline"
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
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#047857] flex items-center justify-center text-white text-sm font-bold">
              <Wallet size={18} />
            </div>
            <span className="text-lg font-bold text-[#047857]">meubolso.</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600 hidden sm:block">
              Bem-vindo, {profile ?? "Usuário"}
            </span>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-600 hover:text-[#047857] hover:border-[#047857] transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-8 py-12">
        <div className="mb-12">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            Olá, {profile ? `perfil ${profile}` : "usuário"}!
          </h1>
          <p className="text-slate-600">
            Aqui está o resumo das suas finanças. Controle seus gastos, dívidas e metas em um só lugar.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Saldo Disponível</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">R$ 0,00</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#10b981]/20 flex items-center justify-center text-[#10b981]">
                <DollarSign size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Gastos do Mês</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(totalExpenses)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#ef4444]/20 flex items-center justify-center text-[#ef4444]">
                <BarChart3 size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Dívidas Ativas</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(totalDebts)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#f59e0b]/20 flex items-center justify-center text-[#f59e0b]">
                <CreditCard size={24} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
          <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-bold text-slate-900">Gastos do Mês</h3>
              <button
                onClick={onAddExpense}
                className="flex items-center gap-2 px-4 py-2 bg-[#047857] hover:bg-[#065f46] text-xs text-white font-medium rounded-md"
              >
                <Plus size={16} /> Adicionar Despesa
              </button>
            </div>
            <div className="h-80 bg-[#f8fafc] rounded-lg border border-slate-200 p-4">
              <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                Gráfico de gastos mensais (BarChart3) - dados serão exibidos aqui após adicionar despesas
              </div>
            </div>
            <div className="mt-8 space-y-4">
              <h4 className="text-sm font-medium text-slate-400 uppercase tracking-wider">Últimas Despesas</h4>
              {expenses.length > 0 ? (
                expenses.slice(0, 5).map((e) => (
                  <div key={e.id} className="flex items-center justify-between py-4 border-b border-slate-100 text-sm last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#f1f5f9] flex items-center justify-center text-xs text-slate-400">
                        {e.category?.[0]?.toUpperCase() ?? "?"}
                      </div>
                      <span className="text-slate-700">{e.description}</span>
                    </div>
                    <span className="text-[#ef4444] font-medium">- {formatCurrency(e.value)}</span>
                  </div>
                ))
              ) : (
                <p className="text-slate-500 text-sm text-center py-8">Nenhuma despesa cadastrada</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-bold text-slate-900">Dívidas</h3>
              <button
                onClick={onAddDebt}
                className="flex items-center gap-2 px-4 py-2 bg-[#047857] hover:bg-[#065f46] text-xs text-white font-medium rounded-md"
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
                      <span className="text-slate-400">{d.due_date}</span>
                    </div>
                    <span className="text-[#ef4444] font-medium">{formatCurrency(d.total_value)}</span>
                  </div>
                ))
              ) : (
                <p className="text-slate-500 text-sm text-center py-8">Nenhuma dívida cadastrada</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm mb-12">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-bold text-slate-900">Metas e Poupança</h3>
            <button
              onClick={onAddGoal}
              className="flex items-center gap-2 px-4 py-2 bg-[#047857] hover:bg-[#065f46] text-xs text-white font-medium rounded-md"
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
                      <span className="text-slate-500">{formatCurrency(g.current_value)} / {formatCurrency(g.target_value)}</span>
                    </div>
                    <div className="w-full h-2 bg-[#e2e8f0] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#047857] transition-all duration-500"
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
              <p className="text-slate-500 text-sm text-center py-12">
                Nenhuma meta cadastrada. Crie sua primeira meta de economia!
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Ingressos vs Egressos</h3>
            <div className="h-64 bg-[#f8fafc] rounded-lg border border-slate-200 flex items-center justify-center text-slate-400 text-sm">
              Gráfico de pizza: onde seu dinheiro está indo
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Resumo</h3>
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Gastos este mês</span>
                <span className="text-slate-700">{formatCurrency(totalExpenses)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Dívidas ativas</span>
                <span className="text-slate-700">{debts.length} itens</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Metas em andamento</span>
                <span className="text-slate-700">{goals.length} itens</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
