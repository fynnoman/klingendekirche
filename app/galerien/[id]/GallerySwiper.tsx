"use client";

import { useRef, useState } from "react";
import type { GalleryImageRow } from "@/lib/content/types";
import { useLang } from "@/components/LanguageProvider";

export default function GallerySwiper({ images }: { images: GalleryImageRow[] }) {
  const { lang } = useLang();
  const ref = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);

  const captionFor = (img: GalleryImageRow): string =>
    lang === "en" && img.caption_en && img.caption_en.trim()
      ? img.caption_en
      : img.caption_de ?? "";
  const prevLabel = lang === "en" ? "Previous image" : "Vorheriges Bild";
  const nextLabel = lang === "en" ? "Next image" : "Nächstes Bild";
  const imgLabel = lang === "en" ? "Image" : "Bild";

  function scrollTo(i: number) {
    const el = ref.current;
    if (!el) return;
    const target = el.children[i] as HTMLElement | undefined;
    if (!target) return;
    el.scrollTo({ left: target.offsetLeft, behavior: "smooth" });
    setActive(i);
  }

  function onScroll() {
    const el = ref.current;
    if (!el) return;
    const w = el.clientWidth;
    const i = Math.round(el.scrollLeft / w);
    if (i !== active) setActive(i);
  }

  if (images.length === 0) return null;

  return (
    <div className="relative">
      <div
        ref={ref}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-3xl border border-royal-700/10 bg-cream-100/40"
        style={{ scrollbarWidth: "none" }}
      >
        {images.map((img) => (
          <figure
            key={img.id}
            className="relative flex h-[60vh] max-h-[640px] min-h-[320px] w-full flex-shrink-0 snap-center items-center justify-center bg-cream-100 sm:h-[70vh] sm:max-h-[760px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.image_url}
              alt={captionFor(img)}
              className="max-h-full max-w-full object-contain"
              loading="lazy"
            />
            {captionFor(img) && (
              <figcaption className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-royal-900/70 to-transparent px-5 py-4 text-sm text-cream-50">
                {captionFor(img)}
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => scrollTo(Math.max(0, active - 1))}
            aria-label={prevLabel}
            className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-royal-700/15 bg-white/85 text-royal-800 shadow-plate backdrop-blur hover:bg-white"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollTo(Math.min(images.length - 1, active + 1))}
            aria-label={nextLabel}
            className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-royal-700/15 bg-white/85 text-royal-800 shadow-plate backdrop-blur hover:bg-white"
          >
            ›
          </button>
          <div className="mt-4 flex items-center justify-center gap-1.5">
            {images.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollTo(i)}
                aria-label={`${imgLabel} ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === active ? "w-6 bg-royal-800" : "w-1.5 bg-royal-700/25 hover:bg-royal-700/50"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
