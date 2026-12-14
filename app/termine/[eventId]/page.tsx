import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import PageHero from "@/components/PageHero";
import FadeIn from "@/components/FadeIn";
import { getEventById } from "@/lib/tickets/queries";
import { formatEUR, formatEventDate } from "@/lib/tickets/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const event = await getEventById(eventId).catch(() => null);
  if (!event) return { title: "Konzert" };
  return {
    title: event.title_de,
    description: event.subtitle_de ?? undefined
  };
}

export default async function EventDetailPage({
  params
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const event = await getEventById(eventId).catch(() => null);
  if (!event || event.archived) notFound();

  const saleOpen =
    event.sale_active && event.price_cents > 0 && event.capacity > 0;
  const soldOut = event.capacity > 0 && event.seats_sold >= event.capacity;

  const descriptionParagraphs = (event.description_de ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const gallery = event.gallery_urls ?? [];

  return (
    <>
      <PageHero
        eyebrow={formatEventDate(event.date, "de")}
        title={event.title_de}
        subtitle={event.subtitle_de ?? undefined}
      />

      <section className="py-14">
        <div className="container-wide">
          <div className="grid gap-12 md:grid-cols-12 md:gap-16">
            <div className="md:col-span-7">
              {event.image_url && (
                <FadeIn>
                  <div className="relative mb-10 overflow-hidden rounded-3xl border border-royal-700/10 bg-cream-100/70 shadow-plate">
                    <div className="relative aspect-[3/4] sm:aspect-[4/5]">
                      <Image
                        src={event.image_url}
                        alt={event.title_de}
                        fill
                        priority
                        sizes="(min-width: 768px) 55vw, 100vw"
                        className="object-contain"
                      />
                    </div>
                  </div>
                </FadeIn>
              )}

              {descriptionParagraphs.length > 0 && (
                <FadeIn delay={0.05}>
                  <article className="space-y-5 text-[16px] leading-relaxed text-neutral-800">
                    {descriptionParagraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </article>
                </FadeIn>
              )}
            </div>

            <aside className="md:col-span-5">
              <div className="sticky top-28 space-y-5">
                <div className="rounded-3xl border border-royal-700/10 bg-cream-100/60 p-7">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-600">
                    Konzertdaten
                  </div>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider text-neutral-500">
                        Datum
                      </dt>
                      <dd className="text-royal-800">
                        {formatEventDate(event.date, "de")}
                        {event.time ? ` · ${event.time}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider text-neutral-500">
                        Ort
                      </dt>
                      <dd className="text-royal-800">{event.venue_de}</dd>
                    </div>
                    {saleOpen && (
                      <div>
                        <dt className="text-[11px] uppercase tracking-wider text-neutral-500">
                          Preis pro Karte
                        </dt>
                        <dd className="text-royal-800">
                          {formatEUR(event.price_cents, "de")}
                          {event.price_reduced_cents &&
                            event.price_reduced_cents > 0 && (
                              <div className="text-[12px] text-neutral-600">
                                Ermäßigt {formatEUR(event.price_reduced_cents, "de")}
                              </div>
                            )}
                        </dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-6 flex flex-wrap gap-3">
                    {saleOpen && !soldOut ? (
                      <Link
                        href={`/tickets/${event.id}`}
                        className="btn-primary"
                      >
                        Karten bestellen
                      </Link>
                    ) : soldOut ? (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-5 py-2.5 text-[13px] font-semibold text-amber-900">
                        Ausverkauft
                      </span>
                    ) : null}
                    <Link href="/termine" className="btn-ghost">
                      Alle Termine
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {gallery.length > 0 && (
            <div className="mt-20 border-t border-royal-700/10 pt-14">
              <FadeIn>
                <div className="mb-8">
                  <div className="eyebrow">Impressionen</div>
                  <h2 className="display mt-3 text-3xl text-royal-800 sm:text-4xl">
                    Bilder zum Konzert
                  </h2>
                </div>
              </FadeIn>

              <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
                {gallery.map((url, i) => (
                  <FadeIn key={`${url}-${i}`} delay={(i % 3) * 0.05}>
                    <figure className="overflow-hidden rounded-2xl border border-royal-700/10 bg-white shadow-card">
                      <div className="relative aspect-[3/4] overflow-hidden bg-cream-100/70">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`${event.title_de} · Bild ${i + 1}`}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-contain transition-transform duration-500 hover:scale-[1.02]"
                        />
                      </div>
                    </figure>
                  </FadeIn>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
