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

  /* --------------------------------------------------------------------------
     Inicialização: verifica senha salva no localStorage
     ---------------------------------------------------------------------- */
  useEffect(() => {
    const saved = localStorage.getItem("meu_bolso_password");
    if (saved) {
      setSavedPassword(saved);
      setView("dashboard");
      loadDashboardData();
    }
  }, []);

  /* --------------------------------------------------------------------------
     Quiz
     ---------------------------------------------------------------------- */
  const handleQuizAnswer = (answerId: string) => {
    const newAnswers = { ...quizAnswers, [currentQuestion]: answerId };
    setQuizAnswers(newAnswers);

    if (currentQuestion < QUIZ_TOTAL_QUESTIONS - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      setQuizCompleted(true);
      const profile = calculateQuizProfile(newAnswers);
      setQuizProfile(profile);
      // Automático: vai para checkout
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

  /* --------------------------------------------------------------------------
     Pagamento (CAKTO)
     ---------------------------------------------------------------------- */
  const handlePayment = async () => {
    setIsProcessingPayment(true);
    setPaymentError(null);

    try {
      // 1. Obter token OAuth da CAKTO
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

      // 2. Criar pagamento na CAKTO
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

      const paymentData = await paymentResponse.json();

      // Simulação: pagamento aprovado (em produção, verificar webhook/redirect)
      // Aqui redirecionamos para a CAKTO ou simulamos aprovação
      const transactionId = paymentData.transaction_id || "TXN_" + Date.now();

      // 3. Simular aprovação e gerar senha
      // Em produção: aguardar redirect de sucesso da CAKTO
      await new Promise((resolve) => setTimeout(resolve, 1500)); // simula processamento

      const password = generatePassword();
      setGeneratedPassword(password);

      // 4. Criar perfil no Supabase (sem email obrigatório)
      const { error: dbError } = await supabase
        .from("profiles")
        .insert({
          id: transactionId,
          email: null,
          password_hash: null,
          generated_password: password,
          quiz_profile: quizProfile ?? null,
        });

      if (dbError) {
        console.error("Erro ao salvar perfil no Supabase:", dbError);
        // Não bloqueia o fluxo mesmo se falhar o banco
      }

      setView("password");
    } catch (err: any) {
      setPaymentError(err.message || "Pagamento não aprovado. Tente novamente.");
    } finally {
      setIsProcessingPayment(false);
    }
  };

  /* --------------------------------------------------------------------------
     Tela de senha gerada - copiar e login automático
     ---------------------------------------------------------------------- */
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

  /* --------------------------------------------------------------------------
     Login (apenas senha)
     ---------------------------------------------------------------------- */
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    try {
      // Verifica se a senha corresponde a um perfil no Supabase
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

  /* --------------------------------------------------------------------------
     Logout
     ---------------------------------------------------------------------- */
  const handleLogout = () => {
    localStorage.removeItem("meu_bolso_password");
    setSavedPassword(null);
    setView("landing");
    setDashboardData(null);
    setLoginPassword("");
  };

  /* --------------------------------------------------------------------------
     Dashboard data
     ---------------------------------------------------------------------- */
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
      <LandingPage
        currentQuestion={currentQuestion}
        quizAnswers={quizAnswers}
        quizCompleted={quizCompleted}
        handleQuizAnswer={handleQuizAnswer}
        handleSkipQuiz={handleSkipQuiz}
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

  // dashboard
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
   LANDING PAGE
   ============================================================================ */

function LandingPage({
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
  handleSkipQuiz: () => void;
}) {
  return (
    <div className="min-h-screen w-full bg-[#0f172a] text-white">
      <div className="flex flex-col lg:flex-row h-screen min-h-[100vh]">
        {/* LADO ESQUERDO - 50% */}
        <div className="flex-1 bg-[#0f172a] p-8 lg:p-16 flex flex-col justify-between border-r border-[#1e293b]/50">
          <div className="flex flex-col gap-8">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#3b82f6] flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-[#3b82f6]/30">
                MB
              </div>
              <span className="text-2xl font-bold tracking-tight">Meu Bolso</span>
            </div>

            {/* Conteúdo principal */}
            <div className="space-y-6">
              <h1 className="text-4xl lg:text-5xl font-bold leading-tight text-white">
                Controle Financeiro <br />
                <span className="text-[#3b82f6]">Simples</span>
              </h1>
              <p className="text-lg text-[#94a3b8] leading-relaxed max-w-lg">
                Organize suas finanças em minutos, sem complicação. Faça um quiz
                rápido ou pague direto e tenha acesso imediato.
              </p>
              <button
                onClick={() => {}}
                className="flex items-center gap-2 text-[#3b82f6] text-sm font-medium hover:text-[#60a5fa] transition-colors underline-offset-4 hover:underline"
              >
                Saiba mais sobre como funciona <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* Rodapé discreto */}
          <div className="mt-auto pt-8">
            <div className="flex flex-col gap-2 text-xs text-[#64748b]">
              <span>Suporte: suporte@meubolso.com</span>
              <span>Termos de Uso · Política de Privacidade</span>
            </div>
          </div>
        </div>

        {/* LADO DIREITO - 50% */}
        <div className="flex-1 bg-[#1e293b] p-8 lg:p-16 flex flex-col">
          <div className="flex-1 flex flex-col">
            {/* Quiz container */}
            <div className="flex-1 flex flex-col">
              <div className="text-center lg:text-left mb-8">
                <h2 className="text-2xl font-bold text-white mb-2">Descubra seu perfil</h2>
                <p className="text-[#94a3b8] text-sm">
                  Responda 3 perguntas rápidas para identificarmos seu perfil financeiro
                </p>
              </div>

              <QuizCard
                currentQuestion={currentQuestion}
                quizAnswers={quizAnswers}
                quizCompleted={quizCompleted}
                handleQuizAnswer={handleQuizAnswer}
              />
            </div>

            {/* Botão Começar Agora - destaque */}
            <div className="mt-8 lg:mt-12">
              <button
                onClick={handleSkipQuiz}
                className="w-full lg:w-auto lg:px-10 py-4 bg-[#3b82f6] hover:bg-[#2563eb] text-white font-bold text-lg rounded-lg shadow-lg shadow-[#3b82f6]/30 transition-all transform active:scale-[0.98] flex items-center justify-center gap-2"
              >
                Começar Agora
              </button>
              <p className="text-xs text-[#64748b] text-center lg:text-left mt-3">
                Pular o quiz e ir direto ao pagamento
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Overlay de instrução mobile */}
      <div className="lg:hidden fixed bottom-4 left-4 right-4 bg-[#334155] p-4 rounded-lg text-xs text-[#cbd5e1] text-center">
        Em telas pequenas: o quiz aparece primeiro, o texto em baixo. O botão
        "Começar Agora" permanece visível.
      </div>
    </div>
  );
}

/* ============================================================================
   QUIZ CARD
   ============================================================================ */

function QuizCard({
  currentQuestion,
  quizAnswers,
  quizCompleted,
  handleQuizAnswer,
}: {
  currentQuestion: number;
  quizAnswers: Record<number, string>;
  quizCompleted: boolean;
  handleQuizAnswer: (answerId: string) => void;
}) {
  if (quizCompleted) {
    return (
      <div className="flex flex-col items-center justify-center text-center p-8">
        <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 mb-4">
          <CheckCircle2 size={32} />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Quiz concluído!</h3>
        <p className="text-[#94a3b8] text-sm max-w-xs mx-auto">
          Processando suas respostas… você será levado ao pagamento.
        </p>
      </div>
    );
  }

  const question = QUIZ_QUESTIONS[currentQuestion];
  const answered = quizAnswers[currentQuestion];

  return (
    <div className="bg-[#0f172a] rounded-xl p-6 lg:p-8 border border-[#334155]/50 shadow-lg">
      {/* Barra de progresso */}
      <div className="mb-6">
        <div className="flex justify-between text-xs text-[#64748b] mb-2">
          <span>Pergunta {currentQuestion + 1} de {QUIZ_TOTAL_QUESTIONS}</span>
          <span>{Math.round(((currentQuestion + 1) / QUIZ_TOTAL_QUESTIONS) * 100)}%</span>
        </div>
        <div className="w-full h-2 bg-[#334155] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#3b82f6] transition-all duration-300"
            style={{ width: `${((currentQuestion + 1) / QUIZ_TOTAL_QUESTIONS) * 100}%` }}
          />
        </div>
      </div>

      {/* Pergunta */}
      <div className="mb-6">
        <h3 className="text-xl font-bold text-white leading-tight">{question.question}</h3>
      </div>

      {/* Opções */}
      <div className="space-y-3">
        {question.options.map((opt) => {
          const isSelected = answered === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => handleQuizAnswer(opt.id)}
              className={`w-full text-left px-5 py-4 rounded-lg border transition-all duration-200 flex items-center justify-between ${
                isSelected
                  ? "bg-[#3b82f6]/20 border-[#3b82f6] text-white shadow-[0_0_15px_rgba(59,130,246,0.3)]"
                  : "bg-[#0f172a] border-[#334155]/50 text-[#cbd5e1] hover:border-[#3b82f6] hover:text-white hover:bg-[#3b82f6]/10"
              }`}
            >
              <span className="font-medium">{opt.text}</span>
              {isSelected && <CheckCircle2 size={18} className="text-[#3b82f6]" />}
            </button>
          );
        })}
      </div>

      {answered && currentQuestion < QUIZ_TOTAL_QUESTIONS - 1 && (
        <div className="mt-6 pt-6 border-t border-[#334155]/50 flex items-center justify-between">
          <span className="text-xs text-[#64748b]">Resposta selecionada</span>
          <button
            onClick={() => handleQuizAnswer(answered)}
            className="text-xs text-[#3b82f6] font-medium hover:underline flex items-center gap-1"
          >
            Próxima pergunta <ChevronRight size={14} />
          </button>
        </div>
      )}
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
    <div className="min-h-screen bg-[#0f172a] text-white flex flex-col">
      <header className="bg-[#1e293b] border-b border-[#334155] p-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#3b82f6] flex items-center justify-center text-white font-bold">
              MB
            </div>
            <span className="text-lg font-bold">Meu Bolso</span>
          </div>
          <a
            href="/"
            className="text-sm text-[#94a3b8] hover:text-white underline-offset-2 hover:underline"
          >
            ← Voltar
          </a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto py-10 px-6">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white mb-4">Processar Pagamento</h1>
          <p className="text-5xl font-extrabold text-[#3b82f6] tracking-tight">
            {formatCurrency(value)}
          </p>
          <p className="text-[#64748b] mt-2">Pagamento único via CAKTO</p>
        </div>

        {/* Erro */}
        {error && (
          <div className="mb-8 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-3">
            <XCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* Formulário de pagamento */}
        <div className="bg-[#1e293b] rounded-xl p-8 lg:p-12 border border-[#334155]/50 shadow-2xl max-w-lg mx-auto">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <CreditCard size={20} className="text-[#3b82f6]" />
              <h3 className="text-lg font-bold text-white">Dados do Cartão</h3>
            </div>
            <p className="text-sm text-[#64748b]">Integração segura com CAKTO</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-2 uppercase tracking-wider">
                Nome do portador
              </label>
              <input
                type="text"
                placeholder="João da Silva"
                className="w-full px-4 py-3 rounded-lg bg-[#0f172a] border border-[#334155] text-white focus:outline-none focus:border-[#3b82f6] transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-2 uppercase tracking-wider">
                  Número do cartão
                </label>
                <input
                  type="text"
                  placeholder="1234 5678 9012 3456"
                  maxLength={19}
                  className="w-full px-4 py-3 rounded-lg bg-[#0f172a] border border-[#334155] text-white focus:outline-none focus:border-[#3b82f6] transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-2 uppercase tracking-wider">
                  Validade
                </label>
                <input
                  type="text"
                  placeholder="MM/AA"
                  className="w-full px-4 py-3 rounded-lg bg-[#0f172a] border border-[#334155] text-white focus:outline-none focus:border-[#3b82f6] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-2 uppercase tracking-wider">
                CVV
              </label>
              <input
                type="text"
                placeholder="123"
                maxLength={4}
                className="w-full px-4 py-3 rounded-lg bg-[#0f172a] border border-[#334155] text-white focus:outline-none focus:border-[#3b82f6] transition-colors"
              />
            </div>

            <div className="pt-4">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-[#94a3b8]">
                <input type="checkbox" className="rounded text-[#3b82f6] focus:ring-[#3b82f6]" />
                Salvar este cartão para próximas compras
              </label>
            </div>
          </div>

          <div className="mt-10">
            <button
              onClick={onPayment}
              disabled={isProcessing}
              className="w-full py-5 px-6 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-lg transition-colors shadow-lg shadow-[#3b82f6]/30 flex items-center justify-center gap-2"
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

          <div className="mt-6 text-xs text-center text-[#64748b]">
            Pagamento processado de forma segura pela CAKTO. Sem cobranças
            adicionais.
          </div>
        </div>

        <div className="mt-10 text-center text-xs text-[#64748b]">
          Valor fixo: {formatCurrency(value)} • Pagamento único • Acesso
          imediato após aprovação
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
    <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#1e293b] rounded-2xl p-8 lg:p-12 border border-[#334155]/50 shadow-2xl text-center">
        <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 mx-auto mb-6">
          <CheckCircle2 size={40} />
        </div>

        <h2 className="text-2xl font-bold text-white mb-2">Pagamento Aprovado ✅</h2>
        <p className="text-[#94a3b8] text-sm mb-8">
          Sua senha de acesso foi gerada com sucesso.
        </p>

        <div className="mb-8">
          <p className="text-xs font-medium text-[#64748b] uppercase tracking-wider mb-3">
            Sua senha de login
          </p>
          <div className="flex items-center justify-between px-4 py-4 rounded-lg bg-[#0f172a] border border-[#334155]">
            <span className="text-2xl font-bold text-white letter-wider">{password}</span>
            <button
              onClick={onCopy}
              className="text-[#3b82f6] text-sm font-medium hover:text-[#60a5fa] transition-colors"
            >
              Copiar
            </button>
          </div>
        </div>

        <p className="text-sm text-[#94a3b8] mb-8">
          Guarde esta senha. Ela será seu único login para acessar o Meu Bolso.
        </p>

        <button
          onClick={onLogin}
          className="w-full py-4 px-6 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white font-bold text-lg transition-colors shadow-lg shadow-[#3b82f6]/30"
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
    <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#1e293b] rounded-2xl p-8 lg:p-12 border border-[#334155]/50 shadow-2xl">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-8 h-8 rounded-full bg-[#3b82f6] flex items-center justify-center text-white font-bold">
            MB
          </div>
          <span className="text-xl font-bold">Meu Bolso</span>
        </div>

        <h2 className="text-2xl font-bold text-white mb-2">Entrar na Minha Conta</h2>
        <p className="text-[#94a3b8] text-sm mb-8">
          Digite sua senha de acesso gerada no pagamento.
        </p>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-3">
            <XCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={onLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-2 uppercase tracking-wider">
              Senha de acesso
            </label>
            <input
              type="password"
              placeholder="A7B3C4D5"
              className="w-full px-4 py-4 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-lg focus:outline-none focus:border-[#3b82f6] transition-colors"
            />
          </div>

          <button
            type="submit"
            className="w-full py-4 px-6 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white font-bold text-lg transition-colors shadow-lg shadow-[#3b82f6]/30"
          >
            Entrar na Minha Conta
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-[#334155]/50 text-center">
          <p className="text-sm text-[#64748b] mb-3">
            Não tem uma senha?{" "}
            <button
              onClick={onReset}
              className="text-[#3b82f6] font-medium hover:underline"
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
    <div className="min-h-screen bg-[#0f172a] text-white">
      {/* Top bar */}
      <header className="bg-[#1e293b] border-b border-[#334155] sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#3b82f6] flex items-center justify-center text-white font-bold">
              MB
            </div>
            <span className="text-lg font-bold">Meu Bolso</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-[#94a3b8] hidden sm:block">
              Bem-vindo, {profile ?? "Usuário"}
            </span>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#334155] text-sm text-[#94a3b8] hover:text-white hover:border-[#3b82f6] transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Boas-vindas */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Olá, {profile ? `perfil ${profile}` : "usuário"}!
          </h1>
          <p className="text-[#94a3b8]">
            Aqui está o resumo das suas finanças. Controle seus gastos, dívidas e metas em um só lugar.
          </p>
        </div>

        {/* Resumo geral */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#64748b] uppercase tracking-wider">Saldo Disponível</p>
                <p className="text-2xl font-bold text-white mt-1">R$ 0,00</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#3b82f6]/20 flex items-center justify-center text-[#3b82f6]">
                <DollarSign size={24} />
              </div>
            </div>
          </div>
          <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#64748b] uppercase tracking-wider">Gastos do Mês</p>
                <p className="text-2xl font-bold text-white mt-1">{formatCurrency(totalExpenses)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#ef4444]/20 flex items-center justify-center text-[#ef4444]">
                <BarChart3 size={24} />
              </div>
            </div>
          </div>
          <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#64748b] uppercase tracking-wider">Dívidas Ativas</p>
                <p className="text-2xl font-bold text-white mt-1">{formatCurrency(totalDebts)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#f59e0b]/20 flex items-center justify-center text-[#f59e0b]">
                <CreditCard size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Gastos do mês + Dívidas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Gastos */}
          <div className="lg:col-span-2 bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-white">Gastos do Mês</h3>
              <button
                onClick={onAddExpense}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-xs text-white font-medium"
              >
                <Plus size={16} /> Adicionar Despesa
              </button>
            </div>
            <div className="h-64 bg-[#0f172a] rounded-lg border border-[#334155]/50 p-4">
              <div className="flex items-center justify-center h-full text-[#64748b] text-sm">
                Gráfico de gastos mensais (BarChart3) - dados serão exibidos aqui após adicionar despesas
              </div>
            </div>
            <div className="mt-6 space-y-3">
              <h4 className="text-sm font-medium text-[#94a3b8] uppercase tracking-wider">Últimas Despesas</h4>
              {expenses.length > 0 ? (
                expenses.slice(0, 5).map((e) => (
                  <div key={e.id} className="flex items-center justify-between py-3 border-b border-[#334155]/30 text-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#334155] flex items-center justify-center text-xs text-[#94a3b8]">
                        {e.category?.[0]?.toUpperCase() ?? "?"}
                      </div>
                      <span className="text-[#cbd5e1]">{e.description}</span>
                    </div>
                    <span className="text-[#ef4444] font-medium">- {formatCurrency(e.value)}</span>
                  </div>
                ))
              ) : (
                <p className="text-[#64748b] text-sm text-center py-4">Nenhuma despesa cadastrada</p>
              )}
            </div>
          </div>

          {/* Dívidas */}
          <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-white">Dívidas</h3>
              <button
                onClick={onAddDebt}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-xs text-white font-medium"
              >
                <Plus size={16} /> Registrar Dívida
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between py-3 border-b border-[#334155]/30 text-sm">
                <span className="text-[#cbd5e1]">Total devido</span>
                <span className="text-[#ef4444] font-medium">{formatCurrency(totalDebts)}</span>
              </div>
              {debts.length > 0 ? (
                debts.slice(0, 5).map((d) => (
                  <div key={d.id} className="py-3 border-b border-[#334155]/30 text-sm">
                    <div className="flex justify-between mb-1">
                      <span className="text-[#cbd5e1]">{d.name}</span>
                      <span className="text-[#94a3b8]">{d.due_date}</span>
                    </div>
                    <span className="text-[#ef4444] font-medium">{formatCurrency(d.total_value)}</span>
                  </div>
                ))
              ) : (
                <p className="text-[#64748b] text-sm text-center py-4">Nenhuma dívida cadastrada</p>
              )}
            </div>
          </div>
        </div>

        {/* Metas e Poupança */}
        <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-white">Metas e Poupança</h3>
            <button
              onClick={onAddGoal}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-xs text-white font-medium"
            >
              <Plus size={16} /> Nova Meta
            </button>
          </div>
          <div className="space-y-4">
            {goals.length > 0 ? (
              goals.map((g) => {
                const progress = Math.min((g.current_value / g.target_value) * 100, 100);
                return (
                  <div key={g.id} className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#cbd5e1]">{g.title}</span>
                      <span className="text-[#94a3b8]">{formatCurrency(g.current_value)} / {formatCurrency(g.target_value)}</span>
                    </div>
                    <div className="w-full h-2 bg-[#334155] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3b82f6] transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    {progress >= 100 && (
                      <div className="flex items-center gap-2 text-xs text-green-400">
                        <CheckCircle2 size={14} />
                        <span className="font-medium">Meta alcançada! 🎉</span>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-[#64748b] text-sm text-center py-6">
                Nenhuma meta cadastrada. Crie sua primeira meta de economia!
              </p>
            )}
          </div>
        </div>

        {/* Visão geral financeira */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <h3 className="text-lg font-bold text-white mb-4">Ingressos vs Egressos</h3>
            <div className="h-48 bg-[#0f172a] rounded-lg border border-[#334155]/50 flex items-center justify-center text-[#64748b] text-sm">
              Gráfico de pizza: onde seu dinheiro está indo
            </div>
          </div>
          <div className="bg-[#1e293b] rounded-xl p-6 border border-[#334155]/50">
            <h3 className="text-lg font-bold text-white mb-4">Resumo</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[#94a3b8]">Gastos este mês</span>
                <span className="text-[#cbd5e1]">{formatCurrency(totalExpenses)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#94a3b8]">Dívidas ativas</span>
                <span className="text-[#cbd5e1]">{debts.length} itens</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#94a3b8]">Metas em andamento</span>
                <span className="text-[#cbd5e1]">{goals.length} itens</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
