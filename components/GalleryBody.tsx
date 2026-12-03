"use client";

import { useLang } from "./LanguageProvider";

export default function GalleryBody({
  body_de,
  body_en
}: {
  body_de: string | null;
  body_en: string | null;
}) {
  const { lang } = useLang();
  const html =
    lang === "en" && body_en && body_en.trim().length > 0
      ? body_en
      : body_de ?? "";
  if (!html) return null;
  return (
    <article
      className="prose-gallery mx-auto mt-10 max-w-3xl text-[16px] leading-relaxed text-neutral-800"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
