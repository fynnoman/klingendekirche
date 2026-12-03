"use client";

import Link from "next/link";
import { useState } from "react";
import { useLang } from "./LanguageProvider";

export type ArchiveEntry = {
  id: string;
  title_de: string;
  title_en: string | null;
  date: string | null;
  excerpt_de: string | null;
  excerpt_en: string | null;
  cover_url: string | null;
};

type YearBucket = {
  year: number;
  entries: ArchiveEntry[];
};

function pick(de: string | null | undefined, en: string | null | undefined, lang: "de" | "en") {
  if (lang === "en" && en && en.trim()) return en;
  return de ?? "";
}

function formatDate(iso: string | null, lang: "de" | "en"): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(lang === "en" ? "en-GB" : "de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
}

export default function ArchiveAccordion({ buckets }: { buckets: YearBucket[] }) {
  const { lang } = useLang();
  const [openYear, setOpenYear] = useState<number | null>(
    buckets[0]?.year ?? null
  );

  const yearLabel = lang === "en" ? "Year" : "Jahr";
  const sectionLabel = lang === "en" ? "Photo galleries" : "Fotogalerien";
  const noImgLabel = lang === "en" ? "No image" : "Kein Bild";
  const detailLabel =
    lang === "en" ? "» View details" : "» Details anschauen";

  return (
    <div className="space-y-4">
      {buckets.map((b) => {
        const isOpen = openYear === b.year;
        const count = b.entries.length;
        const countLabel =
          lang === "en"
            ? `${count} ${count === 1 ? "entry" : "entries"}`
            : `${count} ${count === 1 ? "Eintrag" : "Einträge"}`;
        return (
          <div
            key={b.year}
            className="overflow-hidden rounded-2xl border border-royal-700/10 bg-white shadow-card"
          >
            <button
              type="button"
              onClick={() => setOpenYear(isOpen ? null : b.year)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-6 px-6 py-5 text-left transition hover:bg-cream-100/70 sm:px-8 sm:py-6"
            >
              <div className="flex items-baseline gap-4">
                <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-600">
                  {yearLabel}
                </span>
                <span className="headline text-xl font-medium text-royal-800 sm:text-2xl">
                  {sectionLabel} {b.year}
                </span>
                <span className="text-sm italic text-neutral-500">
                  {countLabel}
                </span>
              </div>
              <span
                aria-hidden
                className={`shrink-0 text-royal-700 transition-transform duration-300 ${
                  isOpen ? "rotate-45" : ""
                }`}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              </span>
            </button>

            {isOpen && (
              <div className="border-t border-royal-700/10 bg-cream-50/40 px-4 py-6 sm:px-8">
                <ul className="divide-y divide-royal-700/10">
                  {b.entries.map((e) => {
                    const title = pick(e.title_de, e.title_en, lang);
                    const excerpt = pick(e.excerpt_de, e.excerpt_en, lang);
                    return (
                      <li key={e.id} className="py-5 first:pt-0 last:pb-0">
                        <Link
                          href={`/archiv/${e.id}`}
                          className="group grid grid-cols-[112px_1fr] gap-5 sm:grid-cols-[160px_1fr]"
                        >
                          <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-royal-700/10 bg-cream-100 sm:h-28">
                            {e.cover_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={e.cover_url}
                                alt=""
                                loading="lazy"
                                className="max-h-full max-w-full object-contain transition duration-500 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <span className="text-xs uppercase tracking-wider text-neutral-400">
                                {noImgLabel}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="text-[11px] uppercase tracking-[0.18em] text-gold-700">
                              {formatDate(e.date, lang)}
                            </div>
                            <h3 className="headline mt-1 text-base font-medium leading-snug text-royal-800 group-hover:text-gold-700 sm:text-lg">
                              {title}
                            </h3>
                            {excerpt && (
                              <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-neutral-700 sm:text-sm">
                                {excerpt}
                              </p>
                            )}
                            <div className="mt-2 text-[12px] font-medium text-royal-700 group-hover:text-gold-700">
                              {detailLabel}
                            </div>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
