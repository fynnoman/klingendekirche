"use client";

import Link from "next/link";
import FadeIn from "@/components/FadeIn";
import { useLang } from "@/components/LanguageProvider";

export type GalerienCardItem = {
  id: string;
  title_de: string;
  title_en: string | null;
  excerpt_de: string | null;
  excerpt_en: string | null;
  cover_url: string | null;
  date: string | null;
};

function pick(de: string | null | undefined, en: string | null | undefined, lang: "de" | "en") {
  if (lang === "en" && en && en.trim().length > 0) return en;
  return de ?? "";
}

function formatDate(iso: string | null, lang: "de" | "en"): string | null {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(lang === "en" ? "en-GB" : "de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
}

export default function GalerienList({ items }: { items: GalerienCardItem[] }) {
  const { lang } = useLang();
  const emptyLabel =
    lang === "en"
      ? "No posts published yet."
      : "Noch keine Beiträge veröffentlicht.";
  const badge = lang === "en" ? "Post" : "Beitrag";
  const openLabel = lang === "en" ? "Open post →" : "Beitrag öffnen →";

  if (items.length === 0) {
    return <p className="text-neutral-600">{emptyLabel}</p>;
  }

  return (
    <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
      {items.map((g, i) => {
        const title = pick(g.title_de, g.title_en, lang);
        const excerpt = pick(g.excerpt_de, g.excerpt_en, lang);
        const dateLabel = formatDate(g.date, lang);
        return (
          <FadeIn key={g.id} delay={(i % 3) * 0.08}>
            <Link
              href={`/galerien/${g.id}`}
              className="group block overflow-hidden rounded-2xl border border-royal-700/10 bg-white shadow-card transition hover:border-gold-300 hover:shadow-plate"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-cream-100">
                {g.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={g.cover_url}
                    alt={title}
                    className="absolute inset-0 h-full w-full object-contain transition duration-700 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                ) : (
                  <div className="absolute inset-0 bg-cream-100" />
                )}
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em]">
                  <span className="text-gold-600">{badge}</span>
                  {dateLabel && (
                    <span className="text-neutral-400">· {dateLabel}</span>
                  )}
                </div>
                <h3 className="headline mt-2 text-lg font-medium leading-snug text-royal-800">
                  {title}
                </h3>
                {excerpt && (
                  <p className="mt-2 line-clamp-3 text-sm text-neutral-700">
                    {excerpt}
                  </p>
                )}
                <div className="mt-4 text-sm font-medium text-royal-700 group-hover:text-gold-600">
                  {openLabel}
                </div>
              </div>
            </Link>
          </FadeIn>
        );
      })}
    </div>
  );
}
