/* Categorias padrão — criadas no primeiro acesso de cada usuário. */

export const DEFAULT_CATEGORIES = [
  { nome: "Alimentação", icone: "utensils", cor: "#F97316" },
  { nome: "Transporte", icone: "car", cor: "#3B82F6" },
  { nome: "Moradia", icone: "house", cor: "#8B5CF6" },
  { nome: "Lazer", icone: "sparkles", cor: "#EC4899" },
  { nome: "Saúde", icone: "heart", cor: "#EF4444" },
  { nome: "Educação", icone: "book", cor: "#0EA5E9" },
  { nome: "Salário", icone: "wallet", cor: "#067A57" },
  { nome: "Outros", icone: "shapes", cor: "#64748B" },
] as const;
