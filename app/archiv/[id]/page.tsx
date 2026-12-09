import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeroLocalized from "@/components/PageHeroLocalized";
import GalleryBody from "@/components/GalleryBody";
import GalleryThumbnails from "@/components/GalleryThumbnails";
import { getGalleryById, listGalleryImages } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const g = await getGalleryById(id).catch(() => null);
  return { title: g?.title_de ?? "Archiv" };
}

function dateLabel(iso: string, lang: "de" | "en"): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString(
    lang === "en" ? "en-GB" : "de-DE",
    { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }
  );
}

export default async function ArchiveDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const gallery = await getGalleryById(id).catch(() => null);
  if (!gallery || gallery.archived) notFound();

  const images = await listGalleryImages(id).catch(() => []);

  return (
    <>
      <PageHeroLocalized
        eyebrow={
          gallery.date
            ? { de: dateLabel(gallery.date, "de"), en: dateLabel(gallery.date, "en") }
            : { de: "Archiv", en: "Archive" }
        }
        title={{ de: gallery.title_de, en: gallery.title_en }}
        subtitle={
          gallery.excerpt_de || gallery.excerpt_en
            ? { de: gallery.excerpt_de ?? "", en: gallery.excerpt_en }
            : undefined
        }
      />

      <section className="py-14">
        <div className="container-rail">
          <GalleryBody body_de={gallery.body_de} body_en={gallery.body_en} />

          {images.length > 0 && (
            <div className="mt-12 border-t border-royal-700/10 pt-10">
              <h2 className="mb-6 text-xs uppercase tracking-[0.18em] text-neutral-500">
                Bilder
              </h2>
              <GalleryThumbnails images={images} />
            </div>
          )}

          <div className="mx-auto mt-12 max-w-3xl border-t border-royal-700/10 pt-6 text-sm">
            <Link
              href="/archiv"
              className="font-medium text-royal-700 hover:text-gold-700"
            >
              « Zurück zur Archiv-Übersicht
            </Link>
          </div>
        </div>
      </section>

      <style>{`
        .prose-gallery h2 {
          font-family: 'Instrument Serif', 'Cormorant Garamond', Georgia, serif;
          font-size: 1.85rem;
          color: #0a1033;
          margin: 1.4em 0 0.4em;
        }
        .prose-gallery h3 {
          font-family: 'Instrument Serif', 'Cormorant Garamond', Georgia, serif;
          font-size: 1.45rem;
          color: #0a1033;
          margin: 1.2em 0 0.3em;
        }
        .prose-gallery p { margin: 0.7em 0; }
        .prose-gallery ul, .prose-gallery ol { margin: 0.7em 0 0.7em 1.25em; }
        .prose-gallery a { color: #0a1033; text-decoration: underline; }
      `}</style>
    </>
  );
}
