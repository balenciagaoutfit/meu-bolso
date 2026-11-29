/* ============================================================================
   Validação de entrada no servidor (zod). Nada é confiado do cliente.
   Todos os valores de dinheiro são CENTAVOS (integer).
   ============================================================================ */

import { z } from "zod";

const cents = z.number().int().positive().max(100_000_000); // até R$ 1 mi
const text = (max: number) => z.string().trim().min(1).max(max);
const uuid = z.string().uuid();

export const createTransactionSchema = z.object({
  tipo: z.enum(["entry", "exit"]),
  valor_centavos: cents,
  categoria_id: uuid.nullable().optional(),
  descricao: z.string().trim().max(140).default(""),
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "data inválida")
    .refine((v) => !Number.isNaN(new Date(v).getTime()), "data inválida"),
  recorrente: z.boolean().default(false),
});

export const updateTransactionSchema = createTransactionSchema.partial();

export const createCategorySchema = z.object({
  nome: text(40),
  icone: text(40),
  cor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "cor inválida"),
});

export const updateCategorySchema = createCategorySchema.partial();

export const createGoalSchema = z.object({
  titulo: text(80),
  valor_alvo_centavos: cents,
  valor_guardado_centavos: z.number().int().min(0).max(100_000_000).default(0),
  prazo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export const updateGoalSchema = createGoalSchema.partial();

export const settingsSchema = z.object({
  tutorial_status: z.enum(["pending", "done", "skipped"]),
});

export const loginSchema = z.object({
  code: z.string().trim().min(6).max(64),
});

/** Erro genérico ao cliente; detalhe fica só no log do servidor. */
export function genericError(message = "Não foi possível concluir. Tente novamente.") {
  return Response.json({ error: message }, { status: 400 });
}
