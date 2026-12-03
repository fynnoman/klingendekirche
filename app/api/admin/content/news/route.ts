import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import {
  deleteNews,
  getNewsById,
  listAllNews,
  upsertNews
} from "@/lib/content/queries";
import type { NewsInput } from "@/lib/content/types";
import { translateText, translateHtml } from "@/lib/translate";

async function autofillEn(input: NewsInput): Promise<NewsInput> {
  const needs = {
    title: !input.title_en && !!input.title_de,
    excerpt: !input.excerpt_en && !!input.excerpt_de,
    body: !input.body_en && !!input.body_de,
    category: !input.category_en && !!input.category_de
  };
  if (!needs.title && !needs.excerpt && !needs.body && !needs.category)
    return input;
  try {
    const [title_en, excerpt_en, body_en, category_en] = await Promise.all([
      needs.title ? translateText(input.title_de) : Promise.resolve(input.title_en ?? null),
      needs.excerpt ? translateText(input.excerpt_de) : Promise.resolve(input.excerpt_en ?? null),
      needs.body ? translateHtml(input.body_de) : Promise.resolve(input.body_en ?? null),
      needs.category ? translateText(input.category_de) : Promise.resolve(input.category_en ?? null)
    ]);
    return {
      ...input,
      title_en: title_en ?? input.title_en ?? null,
      excerpt_en: excerpt_en ?? input.excerpt_en ?? null,
      body_en: body_en ?? input.body_en ?? null,
      category_en: category_en ?? input.category_en ?? null
    };
  } catch (err) {
    console.warn("[translate] news autofill failed:", err);
    return input;
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalize(body: Record<string, unknown>): NewsInput | { error: string } {
  const title_de = typeof body.title_de === "string" ? body.title_de.trim() : "";
  const body_de = typeof body.body_de === "string" ? body.body_de : "";
  const published_at =
    typeof body.published_at === "string" ? body.published_at.slice(0, 10) : "";

  if (!title_de) return { error: "title_de_required" };
  if (!published_at || !/^\d{4}-\d{2}-\d{2}$/.test(published_at))
    return { error: "published_at_required" };

  const s = (v: unknown) =>
    typeof v === "string" ? v.trim() || null : null;

  return {
    id: typeof body.id === "string" ? body.id : undefined,
    title_de,
    title_en: s(body.title_en),
    excerpt_de: s(body.excerpt_de),
    excerpt_en: s(body.excerpt_en),
    body_de,
    body_en: typeof body.body_en === "string" ? body.body_en || null : null,
    category_de: s(body.category_de),
    category_en: s(body.category_en),
    image_url: s(body.image_url),
    published_at,
    archived: Boolean(body.archived)
  };
}

async function ensureAdmin() {
  return isAdminRequest();
}

export async function GET() {
  if (!(await ensureAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const items = await listAllNews();
  return NextResponse.json({ ok: true, items });
}

export async function POST(req: Request) {
  if (!(await ensureAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const normalized = normalize(body);
  if ("error" in normalized)
    return NextResponse.json({ ok: false, error: normalized.error }, { status: 400 });
  const withEn = await autofillEn(normalized);
  const saved = await upsertNews(withEn);
  return NextResponse.json({ ok: true, item: saved });
}

export const PATCH = POST;

export async function DELETE(req: Request) {
  if (!(await ensureAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  if (!id) return NextResponse.json({ ok: false, error: "id_required" }, { status: 400 });
  const existing = await getNewsById(id);
  if (!existing)
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  await deleteNews(id);
  return NextResponse.json({ ok: true });
}
