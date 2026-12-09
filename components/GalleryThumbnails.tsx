"use client";

import { useCallback, useEffect, useState } from "react";
import type { GalleryImageRow } from "@/lib/content/types";

type Props = { images: GalleryImageRow[] };

export default function GalleryThumbnails({ images }: Props) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const close = useCallback(() => setOpenIdx(null), []);
  const prev = useCallback(
    () => setOpenIdx((i) => (i === null ? null : (i - 1 + images.length) % images.length)),
    [images.length]
  );
  const next = useCallback(
    () => setOpenIdx((i) => (i === null ? null : (i + 1) % images.length)),
    [images.length]
  );

  useEffect(() => {
    if (openIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [openIdx, close, prev, next]);

  if (images.length === 0) return null;

  const active = openIdx !== null ? images[openIdx] : null;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {images.map((img, i) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setOpenIdx(i)}
            className="group relative aspect-square overflow-hidden rounded-lg bg-neutral-100 transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-royal-700"
            aria-label={img.caption_de ?? `Bild ${i + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.image_url}
              alt={img.caption_de ?? ""}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {img.caption_de && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-2 pt-6 text-[11px] leading-tight text-white opacity-0 transition-opacity group-hover:opacity-100">
                {img.caption_de}
              </div>
            )}
          </button>
        ))}
      </div>

      {active && openIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={close}
        >
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); close(); }}
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-2xl text-white transition hover:bg-white/20"
            aria-label="Schließen"
          >
            ×
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); prev(); }}
                className="absolute left-4 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-2xl text-white transition hover:bg-white/20"
                aria-label="Vorheriges Bild"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); next(); }}
                className="absolute right-4 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-2xl text-white transition hover:bg-white/20"
                aria-label="Nächstes Bild"
              >
                ›
              </button>
            </>
          )}

          <div
            className="flex h-full w-full flex-col items-center justify-center gap-4 px-4 sm:px-16"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.image_url}
              alt={active.caption_de ?? ""}
              className="rounded-md"
              style={{
                width: "auto",
                height: "auto",
                maxWidth: "min(95vw, 1600px)",
                maxHeight: "85vh",
                minHeight: "60vh",
                objectFit: "contain",
                imageRendering: "auto",
              }}
            />
            {active.caption_de && (
              <div className="max-w-2xl text-center text-sm text-white/90">
                {active.caption_de}
              </div>
            )}
            {images.length > 1 && (
              <div className="text-xs text-white/60">
                {openIdx + 1} / {images.length}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
