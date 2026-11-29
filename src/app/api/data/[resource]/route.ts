import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/access";
import { DEFAULT_CATEGORIES } from "@/lib/defaults";
import { assertSameOrigin } from "@/lib/http-security";
import { getSessionUserId } from "@/lib/session";
import {
  createCategorySchema,
  createGoalSchema,
  createTransactionSchema,
  settingsSchema,
} from "@/lib/validation";

const RESOURCES = ["transactions", "categories", "goals", "settings"] as const;
type Resource = (typeof RESOURCES)[number];

function unauthorized() {
  return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
}

function badRequest() {
  return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
}

async function ensureDefaults(userId: string) {
  const admin = getAdminClient();
  const { count } = await admin
    .from("mb_categories")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (!count) {
    await admin.from("mb_categories").insert(
      DEFAULT_CATEGORIES.map((c) => ({ ...c, user_id: userId }))
    );
  }
}

async function ensureSettings(userId: string) {
  const admin = getAdminClient();
  await admin.from("mb_settings").upsert(
    { user_id: userId, tutorial_status: "pending" },
    { onConflict: "user_id", ignoreDuplicates: true }
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  const { resource } = await params;
  if (!RESOURCES.includes(resource as Resource)) return badRequest();

  try {
    const admin = getAdminClient();

    if (resource === "categories") await ensureDefaults(userId);
    if (resource === "settings") await ensureSettings(userId);

    const table =
      resource === "transactions"
        ? "mb_transactions"
        : resource === "categories"
          ? "mb_categories"
          : resource === "goals"
            ? "mb_goals"
            : "mb_settings";

    const query = admin.from(table).select("*").eq("user_id", userId);
    if (resource === "transactions") query.order("data", { ascending: false });

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    console.error("[data:GET]", resource, (error as Error).message);
    return NextResponse.json({ error: "Erro ao carregar" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  }

  const { resource } = await params;
  if (resource !== "settings") return badRequest();

  try {
    const parsed = settingsSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest();
    await ensureSettings(userId);

    const { data, error } = await getAdminClient()
      .from("mb_settings")
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    console.error("[data:PATCH:settings]", (error as Error).message);
    return NextResponse.json({ error: "Erro ao salvar" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  }

  const { resource } = await params;
  if (!RESOURCES.includes(resource as Resource) || resource === "settings") return badRequest();

  try {
    const raw = await request.json();
    const admin = getAdminClient();

    if (resource === "transactions") {
      const parsed = createTransactionSchema.safeParse(raw);
      if (!parsed.success) return badRequest();
      const v = parsed.data;

      if (v.categoria_id) {
        const { data: cat } = await admin
          .from("mb_categories")
          .select("id")
          .eq("id", v.categoria_id)
          .eq("user_id", userId)
          .maybeSingle();
        if (!cat) return badRequest();
      }

      const { data, error } = await admin
        .from("mb_transactions")
        .insert({ ...v, user_id: userId })
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (resource === "categories") {
      const parsed = createCategorySchema.safeParse(raw);
      if (!parsed.success) return badRequest();
      const { data, error } = await admin
        .from("mb_categories")
        .insert({ ...parsed.data, user_id: userId })
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    const parsed = createGoalSchema.safeParse(raw);
    if (!parsed.success) return badRequest();
    const { data, error } = await admin
      .from("mb_goals")
      .insert({ ...parsed.data, user_id: userId })
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("[data:POST]", resource, (error as Error).message);
    return NextResponse.json({ error: "Erro ao salvar" }, { status: 500 });
  }
}
