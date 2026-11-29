import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/access";
import { assertSameOrigin } from "@/lib/http-security";
import { getSessionUserId } from "@/lib/session";
import {
  updateCategorySchema,
  updateGoalSchema,
  updateTransactionSchema,
} from "@/lib/validation";

type Ctx = { params: Promise<{ resource: string; id: string }> };

const TABLES: Record<string, string> = {
  transactions: "mb_transactions",
  categories: "mb_categories",
  goals: "mb_goals",
};

function parseFor(resource: string, raw: unknown) {
  if (resource === "transactions") return updateTransactionSchema.safeParse(raw);
  if (resource === "categories") return updateCategorySchema.safeParse(raw);
  if (resource === "goals") return updateGoalSchema.safeParse(raw);
  return null;
}

function unauthorized() {
  return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
}
function badRequest() {
  return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
}

export async function PATCH(request: Request, { params }: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  }

  const { resource, id } = await params;
  const table = TABLES[resource];
  if (!table || !/^[0-9a-f-]{36}$/i.test(id)) return badRequest();

  try {
    const parsed = parseFor(resource, await request.json());
    if (!parsed || !parsed.success) return badRequest();

    const admin = getAdminClient();

    // Confirma posse antes de alterar.
    const { data: owned } = await admin
      .from(table)
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!owned) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });

    const values = parsed.data as Record<string, any>;

    if (resource === "transactions" && values.categoria_id) {
      const { data: cat } = await admin
        .from("mb_categories")
        .select("id")
        .eq("id", values.categoria_id)
        .eq("user_id", userId)
        .maybeSingle();
      if (!cat) return badRequest();
    }

    const { data, error } = await admin
      .from(table)
      .update(values)
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    console.error("[data:PATCH]", resource, (error as Error).message);
    return NextResponse.json({ error: "Erro ao atualizar" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  }

  const { resource, id } = await params;
  const table = TABLES[resource];
  if (!table || !/^[0-9a-f-]{36}$/i.test(id)) return badRequest();

  try {
    const admin = getAdminClient();
    const { data: owned } = await admin
      .from(table)
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!owned) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });

    const { error } = await admin.from(table).delete().eq("id", id).eq("user_id", userId);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[data:DELETE]", resource, (error as Error).message);
    return NextResponse.json({ error: "Erro ao excluir" }, { status: 500 });
  }
}
