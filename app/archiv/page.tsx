import PageHeroLocalized from "@/components/PageHeroLocalized";
import FadeIn from "@/components/FadeIn";
import ArchiveAccordion from "@/components/ArchiveAccordion";
import type { ArchiveEntry } from "@/components/ArchiveAccordion";
import { listPastYearGalleries } from "@/lib/content/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Archiv" };

export default async function ArchivPage() {
  const galleries = await listPastYearGalleries().catch(() => []);

  const byYear = new Map<number, ArchiveEntry[]>();
  for (const g of galleries) {
    if (!g.date) continue;
    const y = Number(g.date.slice(0, 4));
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push({
      id: g.id,
      title_de: g.title_de,
      title_en: g.title_en,
      date: g.date,
      excerpt_de: g.excerpt_de,
      excerpt_en: g.excerpt_en,
      cover_url: g.cover_url
    });
  }
  const buckets = Array.from(byYear.entries())
    .map(([year, entries]) => ({ year, entries }))
    .sort((a, b) => b.year - a.year);

  return (
    <>
      <PageHeroLocalized
        eyebrow={{ de: "Chronik", en: "Chronicle" }}
        title={{ de: "Archiv", en: "Archive" }}
        subtitle={{
          de: "Alle Berichte und Galerien aus den vergangenen Jahren. Pro Jahr aufklappbar.",
          en: "All posts and galleries from previous years. Expand year by year."
        }}
      />

      <section className="py-16">
        <div className="container-wide">
          {galleries.length === 0 ? (
            <FadeIn>
              <p className="text-neutral-600">
                Noch keine Einträge im Archiv.
              </p>
            </FadeIn>
          ) : (
            <FadeIn>
              <ArchiveAccordion buckets={buckets} />
            </FadeIn>
          )}
        </div>
      </section>
    </>
  );
}
