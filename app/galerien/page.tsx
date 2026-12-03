import PageHeroLocalized from "@/components/PageHeroLocalized";
import GalerienList from "@/components/GalerienList";
import type { GalerienCardItem } from "@/components/GalerienList";
import { listCurrentYearGalleries } from "@/lib/content/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Galerien" };

export default async function GalerienPage() {
  const items = await listCurrentYearGalleries().catch(() => []);
  const currentYear = new Date().getFullYear();
  const cards: GalerienCardItem[] = items.map((g) => ({
    id: g.id,
    title_de: g.title_de,
    title_en: g.title_en,
    excerpt_de: g.excerpt_de,
    excerpt_en: g.excerpt_en,
    cover_url: g.cover_url,
    date: g.date
  }));
  return (
    <>
      <PageHeroLocalized
        eyebrow={{
          de: `Dieses Jahres · ${currentYear}`,
          en: `This year · ${currentYear}`
        }}
        title={{ de: "Beiträge und Galerien", en: "Posts and Galleries" }}
        subtitle={{
          de: "Berichte und Bilder von Konzerten, Weihen und besonderen Momenten des laufenden Jahres. Beiträge aus vergangenen Jahren finden Sie im Archiv.",
          en: "Reports and photos from concerts, dedications and special moments of the current year. Posts from previous years can be found in the archive."
        }}
      />

      <section className="py-16">
        <div className="container-wide">
          <GalerienList items={cards} />
        </div>
      </section>
    </>
  );
}
