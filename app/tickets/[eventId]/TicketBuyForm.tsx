"use client";

import { useState } from "react";
import { formatEUR } from "@/lib/tickets/types";
import { SITE } from "@/lib/data";

type Props = {
  eventId: string;
  eventTitle: string;
  priceCents: number;
  priceReducedCents: number | null;
  availableSeats: number;
};

type SubmitState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "error"; message: string };

type Step = "form" | "bank";

type DeliveryMethod = "post" | "box_office";

export default function TicketBuyForm({
  eventId,
  eventTitle,
  priceCents,
  priceReducedCents,
  availableSeats
}: Props) {
  const hasReduced = !!priceReducedCents && priceReducedCents > 0;
  const maxTotal = Math.min(availableSeats, 8);

  const [step, setStep] = useState<Step>("form");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("post");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [street, setStreet] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [quantityReduced, setQuantityReduced] = useState(0);
  const [agree, setAgree] = useState(false);
  const [state, setState] = useState<SubmitState>({ kind: "idle" });

  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [confirmedToken, setConfirmedToken] = useState<string | null>(null);

  const totalCount = quantity + quantityReduced;
  const total = quantity * priceCents + quantityReduced * (priceReducedCents ?? 0);

  function changeRegular(delta: number) {
    setQuantity((q) => {
      const next = Math.max(0, q + delta);
      if (next + quantityReduced > maxTotal) return q;
      if (next + quantityReduced === 0) return q;
      return next;
    });
  }
  function changeReduced(delta: number) {
    setQuantityReduced((q) => {
      const next = Math.max(0, q + delta);
      if (next + quantity > maxTotal) return q;
      if (next + quantity === 0) return q;
      return next;
    });
  }

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (state.kind === "sending") return;
    setState({ kind: "idle" });

    if (!agree) {
      setState({ kind: "error", message: "Bitte den Datenschutzbestimmungen zustimmen." });
      return;
    }
    if (totalCount < 1) {
      setState({ kind: "error", message: "Bitte mindestens eine Karte wählen." });
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setState({ kind: "error", message: "Bitte Vor- und Nachname angeben." });
      return;
    }
    if (deliveryMethod === "post" && (!street.trim() || !postalCode.trim() || !city.trim())) {
      setState({
        kind: "error",
        message: "Für den Postversand bitte vollständige Adresse angeben."
      });
      return;
    }
    if (!phone.trim()) {
      setState({ kind: "error", message: "Bitte Telefonnummer angeben." });
      return;
    }
    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setState({ kind: "error", message: "Die E-Mail-Adresse ist ungültig." });
      return;
    }

    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          street: street.trim(),
          postalCode: postalCode.trim(),
          city: city.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
          deliveryMethod,
          quantity,
          quantity_reduced: quantityReduced
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        const err = (data?.error as string) ?? "unknown";
        setState({
          kind: "error",
          message:
            err === "sold_out"
              ? "Nicht mehr genug Plätze verfügbar."
              : err === "invalid_fields"
                ? "Bitte Pflichtfelder vollständig ausfüllen."
                : err === "sales_closed"
                  ? "Der Verkauf ist derzeit geschlossen."
                  : err === "db_error"
                    ? "Datenbank nicht erreichbar. Bitte später erneut versuchen."
                    : "Die Bestellung konnte nicht gespeichert werden. Bitte später erneut versuchen."
        });
        return;
      }
      setConfirmedOrderId((data.orderId as string) ?? null);
      setConfirmedToken((data.token as string) ?? null);
      setState({ kind: "idle" });
      setStep("bank");
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      setState({
        kind: "error",
        message: "Verbindung fehlgeschlagen. Bitte später erneut versuchen."
      });
    }
  }

  if (step === "bank" && confirmedOrderId) {
    const reference = confirmedOrderId;
    return (
      <div className="space-y-6">
        <div>
          <div className="eyebrow">Bestellung erfasst</div>
          <h2 className="display mt-3 text-3xl text-royal-800">
            Vielen Dank, {firstName}.
          </h2>
          <p className="mt-2 text-sm text-neutral-700">
            Ihre Bestellung ist bei uns eingegangen und reserviert.
            {deliveryMethod === "box_office" ? (
              <>
                {" "}
                Bitte überweisen Sie den Gesamtbetrag an unten stehendes Konto.
                Sobald die Zahlung eingegangen ist, sind die Karten an der
                Abendkasse für Sie hinterlegt.
              </>
            ) : (
              <>
                {" "}
                Bitte überweisen Sie den Gesamtbetrag an unten stehendes Konto.
                Sobald die Zahlung eingegangen ist, senden wir Ihnen die Karten
                per Post an die angegebene Adresse.
              </>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-royal-700/10 bg-cream-100/70 p-6 sm:p-7">
          <dl className="grid gap-3 text-[14px] text-neutral-800 sm:grid-cols-[180px_1fr]">
            <dt className="text-neutral-500">Kontoinhaber</dt>
            <dd>{SITE.bank.holder.de}</dd>

            <dt className="text-neutral-500">IBAN</dt>
            <dd className="font-mono tracking-wide">{SITE.bank.iban}</dd>

            <dt className="text-neutral-500">BIC</dt>
            <dd className="font-mono">{SITE.bank.bic}</dd>

            <dt className="text-neutral-500">Bank</dt>
            <dd>{SITE.bank.name}</dd>

            <dt className="text-neutral-500">Betrag</dt>
            <dd className="font-medium">{formatEUR(total, "de")}</dd>

            <dt className="text-neutral-500">Verwendungszweck</dt>
            <dd className="font-mono text-[13px]">{reference}</dd>

            <dt className="text-neutral-500">Bestellnummer</dt>
            <dd className="font-mono text-[13px]">{confirmedOrderId}</dd>
          </dl>
          <p className="mt-5 text-[13px] leading-relaxed text-neutral-600">
            Bitte geben Sie als Verwendungszweck ausschließlich die oben
            genannte Bestellnummer an, damit wir Ihre Zahlung Ihrer Bestellung
            zweifelsfrei zuordnen können.
          </p>
        </div>

        {confirmedToken && (
          <p className="text-[12px] leading-relaxed text-neutral-500">
            Sie können Ihre Bestellung jederzeit unter{" "}
            <a
              href={`/bestellung/${confirmedToken}`}
              className="underline underline-offset-2"
            >
              Bestellstatus
            </a>{" "}
            einsehen.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submitOrder} className="space-y-6">
      <div>
        <div className="eyebrow">Kartenbestellung</div>
        <h2 className="display mt-3 text-3xl text-royal-800">
          Karten bestellen.
        </h2>
        <p className="mt-2 text-sm text-neutral-600">
          {formatEUR(priceCents, "de")} pro Karte
          {hasReduced && (
            <>
              {" "}
              · Ermäßigt {formatEUR(priceReducedCents!, "de")}
            </>
          )}
          . Zahlung per Überweisung. Bankdaten erhalten Sie direkt nach
          Abschluss der Bestellung.
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className="eyebrow">Zustellart</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <DeliveryOption
            label="Postversand"
            description="Wir senden Ihnen die Karten nach Zahlungseingang per Post."
            selected={deliveryMethod === "post"}
            onSelect={() => setDeliveryMethod("post")}
          />
          <DeliveryOption
            label="Abendkasse"
            description="Karten liegen am Konzerttag für Sie bereit."
            selected={deliveryMethod === "box_office"}
            onSelect={() => setDeliveryMethod("box_office")}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="eyebrow">Ihre Angaben</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vorname*">
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
              autoComplete="given-name"
            />
          </Field>
          <Field label="Nachname*">
            <input
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
              autoComplete="family-name"
            />
          </Field>

          {deliveryMethod === "post" && (
            <>
              <Field label="Straße und Hausnummer*" className="sm:col-span-2">
                <input
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
                  autoComplete="street-address"
                />
              </Field>
              <Field label="Postleitzahl*">
                <input
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
                  autoComplete="postal-code"
                  inputMode="numeric"
                />
              </Field>
              <Field label="Ort*">
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
                  autoComplete="address-level2"
                />
              </Field>
            </>
          )}

          <Field label="Telefon*">
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
              autoComplete="tel"
            />
          </Field>
          <Field label="E-Mail (optional)">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 text-[14px] outline-none focus:border-gold-400"
              autoComplete="email"
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="eyebrow">Karten</legend>
        <QuantityRow
          label={`Regulär · ${formatEUR(priceCents, "de")}`}
          value={quantity}
          onDec={() => changeRegular(-1)}
          onInc={() => changeRegular(+1)}
        />
        {hasReduced && (
          <QuantityRow
            label={`Ermäßigt · ${formatEUR(priceReducedCents!, "de")}`}
            hint="Schüler, Studenten, Auszubildende, Behinderte"
            value={quantityReduced}
            onDec={() => changeReduced(-1)}
            onInc={() => changeReduced(+1)}
          />
        )}
        <div className="text-[12px] text-neutral-500">
          max. {maxTotal} Karten pro Bestellung insgesamt
        </div>
      </fieldset>

      <label className="flex items-start gap-3 text-[13px] text-neutral-700">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-royal-700/30"
        />
        <span>
          Ich habe die{" "}
          <a href="/datenschutz" className="underline underline-offset-2">
            Datenschutzbestimmungen
          </a>{" "}
          gelesen und akzeptiere, dass die Bestelldaten zum Zweck der
          Abwicklung verarbeitet werden.
        </span>
      </label>

      <div className="rounded-xl border border-royal-700/10 bg-cream-100/70 px-5 py-4">
        <div className="flex items-baseline justify-between gap-4 text-[14px]">
          <span className="text-neutral-600">
            Gesamt ({totalCount} {totalCount === 1 ? "Karte" : "Karten"})
          </span>
          <span className="display text-2xl text-royal-800">
            {formatEUR(total, "de")}
          </span>
        </div>
      </div>

      {state.kind === "error" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
          {state.message}
        </div>
      )}

      <p className="text-[12px] leading-relaxed text-neutral-500">
        Mit dem Klick auf „Verbindlich bestellen" wird Ihre Bestellung bei uns
        aufgenommen. Anschließend sehen Sie unsere Bankdaten und den
        Verwendungszweck für die Überweisung.
      </p>

      <button
        type="submit"
        disabled={totalCount < 1 || state.kind === "sending"}
        className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-70"
      >
        {state.kind === "sending" ? "Sendet …" : "Verbindlich bestellen"}
      </button>
    </form>
  );
}

function Field({
  label,
  className = "",
  children
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`grid gap-1.5 ${className}`}>
      <span className="text-[12px] font-medium text-neutral-700">{label}</span>
      {children}
    </label>
  );
}

function DeliveryOption({
  label,
  description,
  selected,
  onSelect
}: {
  label: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`rounded-xl border px-4 py-3 text-left transition ${
        selected
          ? "border-gold-400 bg-white shadow-card"
          : "border-royal-700/15 bg-white/60 hover:border-gold-300"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
            selected ? "border-gold-500" : "border-royal-700/30"
          }`}
        >
          {selected && <span className="h-2 w-2 rounded-full bg-gold-500" />}
        </span>
        <span className="text-[13.5px] font-semibold text-royal-800">
          {label}
        </span>
      </div>
      <p className="mt-1 text-[12px] leading-relaxed text-neutral-600">
        {description}
      </p>
    </button>
  );
}

function QuantityRow({
  label,
  hint,
  value,
  onDec,
  onInc
}: {
  label: string;
  hint?: string;
  value: number;
  onDec: () => void;
  onInc: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-royal-700/10 bg-white px-4 py-3">
      <div>
        <div className="text-[13px] font-semibold text-royal-800">{label}</div>
        {hint && <div className="text-[11px] text-neutral-500">{hint}</div>}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDec}
          className="h-9 w-9 rounded-xl border border-royal-700/15 bg-white text-lg text-royal-800 transition hover:border-gold-300"
          aria-label="Weniger"
        >
          −
        </button>
        <div className="min-w-[2.75rem] rounded-xl border border-royal-700/15 bg-cream-50 px-3 py-1.5 text-center text-base font-medium text-royal-800">
          {value}
        </div>
        <button
          type="button"
          onClick={onInc}
          className="h-9 w-9 rounded-xl border border-royal-700/15 bg-white text-lg text-royal-800 transition hover:border-gold-300"
          aria-label="Mehr"
        >
          +
        </button>
      </div>
    </div>
  );
}
