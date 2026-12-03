import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import {
  deleteGallery,
  getGalleryById,
  listAllGalleries,
  listGalleryImages,
  replaceGalleryImages,
  upsertGallery
} from "@/lib/content/queries";
import type {
  GalleryImageInput,
  GalleryInput
} from "@/lib/content/types";
import { translateText, translateHtml } from "@/lib/translate";

async function autofillEn(input: GalleryInput): Promise<GalleryInput> {
  const needs = {
    title: !input.title_en && !!input.title_de,
    excerpt: !input.excerpt_en && !!input.excerpt_de,
    body: !input.body_en && !!input.body_de
  };
  if (!needs.title && !needs.excerpt && !needs.body) return input;
  try {
    const [title_en, excerpt_en, body_en] = await Promise.all([
      needs.title ? translateText(input.title_de) : Promise.resolve(input.title_en ?? null),
      needs.excerpt ? translateText(input.excerpt_de) : Promise.resolve(input.excerpt_en ?? null),
      needs.body ? translateHtml(input.body_de) : Promise.resolve(input.body_en ?? null)
    ]);
    return {
      ...input,
      title_en: title_en ?? input.title_en ?? null,
      excerpt_en: excerpt_en ?? input.excerpt_en ?? null,
      body_en: body_en ?? input.body_en ?? null
    };
  } catch (err) {
    console.warn("[translate] gallery autofill failed:", err);
    return input;
  }
}

async function autofillImageCaptions(
  images: GalleryImageInput[]
): Promise<GalleryImageInput[]> {
  const toTranslate = images
    .map((img, i) => ({ i, img }))
    .filter(({ img }) => img.caption_de && !img.caption_en);
  if (toTranslate.length === 0) return images;
  try {
    const translated = await Promise.all(
      toTranslate.map(({ img }) => translateText(img.caption_de))
    );
    const out = images.map((img) => ({ ...img }));
    toTranslate.forEach(({ i }, k) => {
      out[i].caption_en = translated[k] ?? null;
    });
    return out;
  } catch (err) {
    console.warn("[translate] gallery caption autofill failed:", err);
    return images;
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalize(body: Record<string, unknown>): GalleryInput | { error: string } {
  const title_de = typeof body.title_de === "string" ? body.title_de.trim() : "";
  if (!title_de) return { error: "title_de_required" };
  const body_de = typeof body.body_de === "string" ? body.body_de : "";
  const s = (v: unknown) => (typeof v === "string" ? v.trim() || null : null);
  const date =
    typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date.slice(0, 10))
      ? body.date.slice(0, 10)
      : null;
  return {
    id: typeof body.id === "string" ? body.id : undefined,
    title_de,
    title_en: s(body.title_en),
    excerpt_de: s(body.excerpt_de),
    excerpt_en: s(body.excerpt_en),
    body_de,
    body_en: typeof body.body_en === "string" ? body.body_en || null : null,
    cover_url: s(body.cover_url),
    date,
    sort_order:
      typeof body.sort_order === "number" ? Math.round(body.sort_order) : 0,
    archived: Boolean(body.archived)
  };
}

function normalizeImages(body: Record<string, unknown>): GalleryImageInput[] {
  const imgs = Array.isArray(body.images) ? body.images : [];
  return imgs.map((raw, i) => {
    const r = raw as Record<string, unknown>;
    return {
      gallery_id: "",
      image_url: typeof r.image_url === "string" ? r.image_url : "",
      caption_de: typeof r.caption_de === "string" ? r.caption_de : null,
      caption_en: typeof r.caption_en === "string" ? r.caption_en : null,
      sort_order: typeof r.sort_order === "number" ? Math.round(r.sort_order) : i
    };
  });
}

export async function GET(req: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (id) {
    const gallery = await getGalleryById(id);
    if (!gallery)
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    const images = await listGalleryImages(id);
    return NextResponse.json({ ok: true, item: gallery, images });
  }
  const items = await listAllGalleries();
  return NextResponse.json({ ok: true, items });
}

export async function POST(req: Request) {
  if (!(await isAdminRequest())) {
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
  const saved = await upsertGallery(withEn);

  const rawImages = normalizeImages(body).map((img) => ({
    ...img,
    gallery_id: saved.id
  }));
  const images = await autofillImageCaptions(rawImages);
  await replaceGalleryImages(saved.id, images);

  return NextResponse.json({
    ok: true,
    item: saved,
    images: await listGalleryImages(saved.id)
  });
}

export const PATCH = POST;

export async function DELETE(req: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  if (!id) return NextResponse.json({ ok: false, error: "id_required" }, { status: 400 });
  const existing = await getGalleryById(id);
  if (!existing)
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  await deleteGallery(id);
  return NextResponse.json({ ok: true });
}
