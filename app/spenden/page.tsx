"use client";
import Link from "next/link";
import PageHero from "@/components/PageHero";
import FadeIn from "@/components/FadeIn";
import { SITE } from "@/lib/data";
import { useLang } from "@/components/LanguageProvider";
import { l } from "@/lib/i18n";

export default function SpendenPage() {
  const { lang } = useLang();

  const pageTitle = lang === "en" ? "Donations" : "Spenden";
  const eyebrow =
    lang === "en" ? "Support the Klingende Kirche" : "Die Klingende Kirche unterstützen";
  const subtitle =
    lang === "en"
      ? "Every donation carries the music further. You support concerts, the organ and the training of young organists."
      : "Jede Spende trägt die Musik weiter. Sie fördern damit Konzerte, die Orgel und die Ausbildung junger Organistinnen und Organisten.";

  const heading =
    lang === "en" ? "Your donation. Our music." : "Ihre Spende. Unsere Musik.";

  const paragraphs: string[] =
    lang === "en"
      ? [
          "The association “Klingende Kirche” has been dedicated to sacred music in Saarlouis-Lisdorf since 1993. Our concerts, the care of the organ and the promotion of young talents within the European Organ Academy are only possible with the help of friends who contribute financially.",
          "Donations complement our membership fees and flow directly into our musical programme. Every amount counts — whether as a one-time gift or as a regular contribution.",
          "Of course a donation is also possible without membership. Simply use the bank details below. For donations above 300 € we are happy to issue a donation receipt on request."
        ]
      : [
          "Der Förderverein „Klingende Kirche\" engagiert sich seit 1993 für eine anspruchsvolle Kirchenmusik in Saarlouis-Lisdorf. Unsere Konzerte, die Pflege der Orgel, die Durchführungen der Internationalen Orgel-Kompositionswettbewerbe und die Nachwuchsförderung im Rahmen der Europäischen Orgelakademien sind nur mit der Hilfe von Unternehmen, Institutionen, Mitgliederinnen und Mitgliedern möglich, die uns dabei finanziell begleiten.",
          "Spenden ergänzen die Mitgliedsbeiträge und fließen unmittelbar in unser musikalisches Programm. Jeder Betrag zählt, ob als einmalige Zuwendung oder als regelmäßige Unterstützung.",
          "Eine Spende ist selbstverständlich auch ohne Mitgliedschaft möglich. Nutzen Sie dafür einfach die nachstehende Kontoverbindung. Für Zuwendungen ab 300 € stellen wir Ihnen auf Wunsch gerne eine Spendenbescheinigung aus."
        ];

  const purposesHeading =
    lang === "en" ? "What your donation supports" : "Wofür Ihre Spende wirkt";
  const purposes =
    lang === "en"
      ? [
          "Concerts and sacred music in St. Crispinus and Crispinianus",
          "Maintenance and care of the organ",
          "European Organ Academy — training young organists",
          "Programme booklets, musical scores and artistic fees"
        ]
      : [
          "Konzerte in der Katholischen Kirche „St. Crispinus und St. Crispinianus\"",
          "Erhalt und Pflege der MAYER-Orgel",
          "Europäische Orgelakademie und Nachwuchsförderung",
          "Internationaler Orgel-Kompositionswettbewerb zur Förderung junger Komponisten",
          "Programmhefte, Noten und Honorare für Künstlerinnen und Künstler"
        ];

  const bankHeading = lang === "en" ? "Bank details" : "Bankverbindung";
  const bankLead =
    lang === "en"
      ? "Please use the following account for your donation. A clear reference such as “Spende” helps us with our bookkeeping."
      : "Bitte nutzen Sie für Ihre Spende die folgende Kontoverbindung. Ein klarer Verwendungszweck wie „Spende“ erleichtert uns die Zuordnung.";
  const bankLabels =
    lang === "en"
      ? {
          holder: "Account holder",
          bank: "Bank",
          iban: "IBAN",
          bic: "BIC",
          purpose: "Reference",
          purposeValue: "Donation Klingende Kirche"
        }
      : {
          holder: "Kontoinhaber",
          bank: "Bank",
          iban: "IBAN",
          bic: "BIC",
          purpose: "Verwendungszweck",
          purposeValue: "Spende Klingende Kirche"
        };

  const receiptHeading =
    lang === "en" ? "Donation receipt" : "Spendenbescheinigung";
  const receiptText =
    lang === "en"
      ? "If you would like a donation receipt, please send us a short message with your donation date, amount and full postal address. We will send the receipt to you by post."
      : "Wenn Sie eine Spendenbescheinigung wünschen, senden Sie uns bitte eine kurze Nachricht mit Spendendatum, Betrag und Ihrer vollständigen Postanschrift. Wir stellen Ihnen die Bescheinigung gerne auf dem Postweg zu.";

  const sideTitle =
    lang === "en" ? "Donate directly" : "Direkt spenden";
  const sideText =
    lang === "en"
      ? "Transfer your donation to our account at Kreissparkasse Saarlouis."
      : "Überweisen Sie Ihre Spende auf unser Konto bei der Kreissparkasse Saarlouis.";
  const writeEmail = lang === "en" ? "Write an e-mail" : "E-Mail schreiben";
  const moreInfo = lang === "en" ? "More information" : "Weitere Information";
  const memberLink =
    lang === "en" ? "Become a member" : "Mitglied werden";
  const vereinLink = lang === "en" ? "The association" : "Der Verein";
  const contactLink = lang === "en" ? "Contact" : "Kontakt";

  return (
    <>
      <PageHero eyebrow={eyebrow} title={pageTitle} subtitle={subtitle} />

      <section className="py-16">
        <div className="container-wide">
          <div className="grid gap-10 md:grid-cols-5">
            <div className="md:col-span-3">
              <FadeIn>
                <h2 className="headline text-2xl font-medium text-royal-800 sm:text-3xl">
                  {heading}
                </h2>
                {paragraphs.map((p, i) => (
                  <p
                    key={i}
                    className="mt-4 text-[15px] leading-relaxed text-neutral-700"
                  >
                    {p}
                  </p>
                ))}

                <div className="mt-10 rounded-2xl border border-royal-700/10 bg-cream-100/70 p-6 sm:p-8">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-gold-600">
                    {purposesHeading}
                  </div>
                  <ul className="mt-4 space-y-2 text-[15px] leading-relaxed text-neutral-700">
                    {purposes.map((p, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-10">
                  <h3 className="headline text-xl text-royal-800">{bankHeading}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-neutral-700">
                    {bankLead}
                  </p>
                  <div className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-royal-700/10 bg-royal-700/10 sm:grid-cols-2">
                    <div className="bg-white px-5 py-4">
                      <div className="text-[10px] uppercase tracking-[0.22em] text-gold-600">
                        {bankLabels.holder}
                      </div>
                      <div className="mt-1 text-sm text-royal-800">
                        {l(SITE.bank.holder, lang)}
                      </div>
                    </div>
                    <div className="bg-white px-5 py-4">
                      <div className="text-[10px] uppercase tracking-[0.22em] text-gold-600">
                        {bankLabels.bank}
                      </div>
                      <div className="mt-1 text-sm text-royal-800">{SITE.bank.name}</div>
                    </div>
                    <div className="bg-white px-5 py-4">
                      <div className="text-[10px] uppercase tracking-[0.22em] text-gold-600">
                        {bankLabels.iban}
                      </div>
                      <div className="mt-1 font-mono text-sm text-royal-800">
                        {SITE.bank.iban}
                      </div>
                    </div>
                    <div className="bg-white px-5 py-4">
                      <div className="text-[10px] uppercase tracking-[0.22em] text-gold-600">
                        {bankLabels.bic}
                      </div>
                      <div className="mt-1 font-mono text-sm text-royal-800">
                        {SITE.bank.bic}
                      </div>
                    </div>
                    <div className="bg-white px-5 py-4 sm:col-span-2">
                      <div className="text-[10px] uppercase tracking-[0.22em] text-gold-600">
                        {bankLabels.purpose}
                      </div>
                      <div className="mt-1 text-sm text-royal-800">
                        {bankLabels.purposeValue}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-10">
                  <h3 className="headline text-xl text-royal-800">
                    {receiptHeading}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-neutral-700">
                    {receiptText}
                  </p>
                  <div className="mt-5 rounded-xl border border-royal-700/10 bg-white p-5 text-sm leading-relaxed text-neutral-800">
                    {l(SITE.nameLong, lang)}
                    <br />
                    {SITE.address.street}
                    <br />
                    {SITE.address.city}
                    <br />
                    <a
                      href={`mailto:${SITE.email}?subject=${encodeURIComponent(
                        lang === "en"
                          ? "Donation receipt Klingende Kirche"
                          : "Spendenbescheinigung Klingende Kirche"
                      )}`}
                      className="text-royal-700 underline hover:text-gold-600"
                    >
                      {SITE.email}
                    </a>
                  </div>
                </div>
              </FadeIn>
            </div>

            <div className="md:col-span-2">
              <FadeIn delay={0.1}>
                <div className="sticky top-28 space-y-4">
                  <div className="rounded-3xl border border-royal-700/10 bg-royal-800 p-8 text-cream-50 shadow-plate">
                    <div className="text-[11px] uppercase tracking-[0.22em] text-gold-200">
                      {pageTitle}
                    </div>
                    <div className="headline mt-2 text-2xl font-medium">
                      {sideTitle}
                    </div>
                    <p className="mt-3 text-sm text-cream-50/85">{sideText}</p>

                    <div className="mt-6 space-y-3 rounded-2xl bg-royal-700/60 p-5 text-sm text-cream-50">
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.22em] text-gold-200">
                          {bankLabels.iban}
                        </div>
                        <div className="mt-1 font-mono">{SITE.bank.iban}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.22em] text-gold-200">
                          {bankLabels.bic}
                        </div>
                        <div className="mt-1 font-mono">{SITE.bank.bic}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.22em] text-gold-200">
                          {bankLabels.bank}
                        </div>
                        <div className="mt-1">{SITE.bank.name}</div>
                      </div>
                    </div>

                    <a
                      href={`mailto:${SITE.email}?subject=${encodeURIComponent(
                        lang === "en"
                          ? "Donation Klingende Kirche"
                          : "Spende Klingende Kirche"
                      )}`}
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-cream-50/25 px-5 py-3 text-sm font-medium text-cream-50 transition hover:bg-white/5"
                    >
                      {writeEmail}
                    </a>
                  </div>

                  <div className="rounded-3xl border border-royal-700/10 bg-cream-100/70 p-6">
                    <div className="text-[11px] uppercase tracking-[0.22em] text-gold-600">
                      {moreInfo}
                    </div>
                    <ul className="mt-4 space-y-3 text-sm">
                      <li>
                        <Link
                          href="/mitgliedschaft"
                          className="flex items-center justify-between text-royal-800 hover:text-gold-600"
                        >
                          {memberLink} <span>→</span>
                        </Link>
                      </li>
                      <li>
                        <Link
                          href="/verein"
                          className="flex items-center justify-between text-royal-800 hover:text-gold-600"
                        >
                          {vereinLink} <span>→</span>
                        </Link>
                      </li>
                      <li>
                        <Link
                          href="/kontakt"
                          className="flex items-center justify-between text-royal-800 hover:text-gold-600"
                        >
                          {contactLink} <span>→</span>
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </FadeIn>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
