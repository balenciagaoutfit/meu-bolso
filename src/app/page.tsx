"use client";

import { useState, useEffect, useCallback } from "react";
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

  useEffect(() => {
    const saved = localStorage.getItem("meu_bolso_password");
    if (saved) {
      setSavedPassword(saved);
      setView("dashboard");
      loadDashboardData();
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

  const handlePayment = async () => {
    setIsProcessingPayment(true);
    setPaymentError(null);

    try {
      const tokenResponse = await fetch(`${process.env.CAKTO_API_URL || "https://api.cakto.com"}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: process.env.CAKTO_CLIENT_ID,
          client_secret: process.env.CAKTO_CLIENT_SECRET,
          grant_type: "client_credentials",
        }),
      });

      if (!tokenResponse.ok) {
        throw new Error("Falha ao autenticar com a CAKTO");
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;

      const paymentResponse = await fetch(`${process.env.CAKTO_API_URL || "https://api.cakto.com"}/v1/payment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          amount: PAYMENT_VALUE_CENTS,
          currency: (process.env.PAYMENT_CURRENCY as string) || "BRL",
          customer_name: "Cliente Meu Bolso",
          customer_email: null,
          redirect_urls: {
            success: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/payment/success`,
            failure: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/payment/failure`,
          },
        }),
      });

      if (!paymentResponse.ok) {
        throw new Error("Falha ao criar pagamento na CAKTO");
      }

      await new Promise((resolve) => setTimeout(resolve, 1500));

      const password = generatePassword();
      setGeneratedPassword(password);

      const { error: dbError } = await supabase
        .from("profiles")
        .insert({
          id: "TXN_" + Date.now(),
          email: null,
          password_hash: null,
          generated_password: password,
          quiz_profile: quizProfile ?? null,
        });

      if (dbError) {
        console.error("Erro ao salvar perfil no Supabase:", dbError);
      }

      setView("password");
    } catch (err: any) {
      setPaymentError(err.message || "Pagamento não aprovado. Tente novamente.");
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
    return <CheckoutView
      value={PAYMENT_VALUE_BRL}
      isProcessing={isProcessingPayment}
      error={paymentError}
      onPayment={handlePayment}
    />;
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
  onPayment,
}: {
  value: number;
  isProcessing: boolean;
  error: string | null;
  onPayment: () => void;
}) {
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
          <a
            href="/"
            className="text-sm text-[#047857] hover:underline"
          >
            ← Voltar
          </a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto py-10 px-8">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-slate-900 mb-4">Processar Pagamento</h1>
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

        <div className="bg-white rounded-2xl p-8 lg:p-12 border border-slate-200 shadow-sm max-w-lg mx-auto">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <CreditCard size={20} className="text-[#047857]" />
              <h3 className="text-lg font-bold text-slate-900">Dados do Cartão</h3>
            </div>
            <p className="text-sm text-slate-600">Integração segura com CAKTO</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">
                Nome do portador
              </label>
              <input
                type="text"
                placeholder="João da Silva"
                className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#047857] transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">
                  Número do cartão
                </label>
                <input
                  type="text"
                  placeholder="1234 5678 9012 3456"
                  maxLength={19}
                  className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#047857] transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">
                  Validade
                </label>
                <input
                  type="text"
                  placeholder="MM/AA"
                  className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#047857] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">
                CVV
              </label>
              <input
                type="text"
                placeholder="123"
                maxLength={4}
                className="w-full px-4 py-3 rounded-lg bg-[#f8fafc] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#047857] transition-colors"
              />
            </div>

            <div className="pt-4">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
                <input type="checkbox" className="rounded text-[#047857] focus:ring-[#047857]" />
                Salvar este cartão para próximas compras
              </label>
            </div>
          </div>

          <div className="mt-10">
            <button
              onClick={onPayment}
              disabled={isProcessing}
              className="w-full py-5 px-6 rounded-xl bg-[#047857] hover:bg-[#065f46] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-lg transition-colors shadow-lg shadow-[#047857]/20 flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Processando via CAKTO…
                </>
              ) : (
                <>
                  <Lock size={20} />
                  Pagar Agora - {formatCurrency(value)}
                </>
              )}
            </button>
          </div>

          <div className="mt-6 text-center text-xs text-slate-400">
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
