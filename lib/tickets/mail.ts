import nodemailer, { type Transporter } from "nodemailer";
import type { OrderRow } from "./types";
import { formatEUR } from "./types";
import { SITE } from "@/lib/data";

type EventMeta = {
  title: string;
  dateLabel: string;
  time?: string | null;
  venue: string;
};

const SITE_URL = () =>
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://klingende-kirche.de";

let cachedTransporter: Transporter | null = null;

function smtpTransporter(): Transporter | null {
  if (cachedTransporter) return cachedTransporter;
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    console.warn(
      "[tickets/mail] SMTP_HOST / SMTP_USER / SMTP_PASS not fully set, skipping mail"
    );
    return null;
  }
  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
  return cachedTransporter;
}

function mailFrom() {
  return (
    process.env.MAIL_FROM ??
    "Klingende Kirche <kontakt@fylumarketing.de>"
  );
}

function replyTo() {
  return process.env.MAIL_REPLY_TO ?? SITE.email;
}

// Fester Zielbriefkasten für neue Bestellbenachrichtigungen. Fällt auf diese
// Adresse zurück, falls in der Env nichts anderes gesetzt ist.
const DEFAULT_ORDER_RECIPIENT = "info@klingende-kirche.de";

function adminRecipient(): string {
  return (
    process.env.ORDER_NOTIFICATION_EMAIL?.trim() ||
    process.env.MAIL_REPLY_TO?.trim() ||
    DEFAULT_ORDER_RECIPIENT
  );
}

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title: string, bodyHtml: string) {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)}</title>
</head>
<body style="margin:0;background:#FDFBF6;font-family:Inter,Arial,sans-serif;color:#111;">
  <div style="max-width:620px;margin:0 auto;padding:36px 24px;">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:400;letter-spacing:-0.005em;color:#141E4E;">
      Klingende Kirche<br>
      <span style="color:#C59F4A;font-size:12px;letter-spacing:0.22em;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">Saarlouis-Lisdorf</span>
    </div>
    <div style="height:1px;background:#C59F4A;opacity:0.3;margin:24px 0;"></div>
    ${bodyHtml}
    <div style="height:1px;background:#C59F4A;opacity:0.2;margin:32px 0 20px;"></div>
    <p style="font-size:12px;color:#777;line-height:1.6;">
      Förderverein „Klingende Kirche“ Saarlouis-Lisdorf e.V.<br>
      Weißdornflur 9 · 66740 Saarlouis-Lisdorf<br>
      <a href="mailto:${replyTo()}" style="color:#141E4E;">${replyTo()}</a>
    </p>
  </div>
</body></html>`;
}

/**
 * An den Besteller: Bestellung angenommen, bitte überweisen. Enthält Bankdaten
 * und Verwendungszweck.
 */
export async function sendOrderReceivedToCustomer(
  order: OrderRow,
  event: EventMeta
) {
  const r = smtpTransporter();
  if (!r) return;
  if (!order.buyer_email) return;

  const amount = formatEUR(order.amount_cents, "de");
  const quantityRegular = order.quantity - order.quantity_reduced;
  const quantityLabel =
    order.quantity_reduced > 0
      ? `${order.quantity} (davon ${quantityRegular} regulär, ${order.quantity_reduced} ermäßigt)`
      : String(order.quantity);

  const html = layout(
    "Ihre Bestellung",
    `
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:500;margin:0 0 8px 0;color:#0A1033;">
      Vielen Dank, ${esc(order.buyer_name)}.
    </h1>
    <p style="font-size:15px;line-height:1.6;color:#333;">
      ${order.delivery_method === "box_office"
        ? "Die Karte(n) liegen auf Ihren Namen reserviert zur Abholung und Bezahlung an der Tageskasse bereit."
        : "Wir haben Ihre Bestellung aufgenommen und prüfen nun den Zahlungseingang. Sobald Ihre Überweisung bei uns eingegangen ist, senden wir Ihnen die Karten per Post an die angegebene Adresse."}
    </p>

    <div style="margin:24px 0;padding:20px 22px;border:1px solid rgba(197,159,74,0.3);background:#FFFEFA;border-radius:10px;">
      <p style="margin:0 0 4px 0;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#C59F4A;">Konzert</p>
      <p style="margin:0 0 14px 0;font-size:20px;font-weight:600;color:#0A1033;">${esc(event.title)}</p>
      <table style="width:100%;font-size:14px;color:#333;">
        <tr><td style="padding:3px 0;color:#777;width:140px;">Datum</td><td>${esc(event.dateLabel)}${event.time ? " · " + esc(event.time) : ""}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Ort</td><td>${esc(event.venue)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Anzahl Karten</td><td>${esc(quantityLabel)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Bestellnummer</td><td style="font-family:ui-monospace,Menlo,monospace;">${esc(order.id)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Betrag</td><td style="font-weight:600;">${amount}</td></tr>
      </table>
    </div>

    <p style="font-size:14px;color:#555;line-height:1.6;margin-top:24px;">
      Herzlichen Dank für Ihre Unterstützung. Wir freuen uns auf Ihren Konzertbesuch.
    </p>
    `
  );

  await r.sendMail({
    from: mailFrom(),
    to: order.buyer_email,
    replyTo: replyTo(),
    subject: `Ihre Bestellung für „${event.title}"`,
    html,
    text:
      `Vielen Dank, ${order.buyer_name}.\n\n` +
      (order.delivery_method === "box_office"
        ? `Die Karte(n) liegen auf Ihren Namen reserviert zur Abholung und Bezahlung an der Tageskasse bereit.\n\n`
        : `Wir haben Ihre Bestellung aufgenommen und prüfen den Zahlungseingang. Sobald Ihre Überweisung bei uns eingegangen ist, senden wir Ihnen die Karten per Post zu.\n\n`) +
      `Konzert: ${event.title}\n` +
      `Datum: ${event.dateLabel}${event.time ? " · " + event.time : ""}\n` +
      `Ort: ${event.venue}\n` +
      `Anzahl Karten: ${quantityLabel}\n` +
      `Bestellnummer: ${order.id}\n` +
      `Betrag: ${amount}\n`
  });
}

/**
 * An die Vereinsadresse: neue Bestellung ist eingegangen.
 */
export async function sendOrderReceivedToAdmin(
  order: OrderRow,
  event: EventMeta
) {
  const r = smtpTransporter();
  if (!r) return;
  const to = adminRecipient();

  const amount = formatEUR(order.amount_cents, "de");
  const quantityRegular = order.quantity - order.quantity_reduced;
  const quantityLabel =
    order.quantity_reduced > 0
      ? `${order.quantity} (davon ${quantityRegular} regulär, ${order.quantity_reduced} ermäßigt)`
      : String(order.quantity);
  const adminUrl = `${SITE_URL()}/admin`;

  const html = layout(
    "Neue Bestellung",
    `
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:500;margin:0 0 8px 0;color:#0A1033;">
      Neue Bestellung eingegangen.
    </h1>
    <p style="font-size:14.5px;line-height:1.6;color:#333;">
      Eine neue Kartenbestellung wartet auf Zahlungseingang.
    </p>

    <div style="margin:22px 0;padding:18px 20px;border:1px solid rgba(197,159,74,0.3);background:#FFFEFA;border-radius:10px;">
      <table style="width:100%;font-size:14px;color:#222;">
        <tr><td style="padding:3px 0;color:#777;width:150px;">Konzert</td><td>${esc(event.title)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Datum</td><td>${esc(event.dateLabel)}${event.time ? " · " + esc(event.time) : ""}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Besteller</td><td>${esc(order.buyer_name)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Zustellart</td><td style="font-weight:600;color:${order.delivery_method === "box_office" ? "#8a5a00" : "#0A1033"};">${order.delivery_method === "box_office" ? "Abendkasse (Abholung am Konzerttag)" : "Postversand"}</td></tr>
        ${order.buyer_street ? `<tr><td style="padding:3px 0;color:#777;">Adresse</td><td>${esc(order.buyer_street)}<br>${esc(order.buyer_postal_code ?? "")} ${esc(order.buyer_city ?? "")}</td></tr>` : ""}
        ${order.buyer_phone ? `<tr><td style="padding:3px 0;color:#777;">Telefon</td><td><a href="tel:${esc(order.buyer_phone)}" style="color:#141E4E;">${esc(order.buyer_phone)}</a></td></tr>` : ""}
        ${order.buyer_email ? `<tr><td style="padding:3px 0;color:#777;">E-Mail</td><td><a href="mailto:${esc(order.buyer_email)}" style="color:#141E4E;">${esc(order.buyer_email)}</a></td></tr>` : ""}
        <tr><td style="padding:3px 0;color:#777;">Karten</td><td>${esc(quantityLabel)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Betrag</td><td style="font-weight:600;">${amount}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Bestellnummer</td><td style="font-family:ui-monospace,Menlo,monospace;">${esc(order.id)}</td></tr>
      </table>
    </div>

    <p style="margin:12px 0 0;">
      <a href="${adminUrl}" style="display:inline-block;background:#0A1033;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:500;">
        Im Admin öffnen
      </a>
    </p>

    <p style="font-size:13px;color:#777;margin-top:16px;">
      Sobald die Zahlung eingegangen ist, markieren Sie die Bestellung im Admin
      als bezahlt.
    </p>
    `
  );

  const address =
    [
      order.buyer_street,
      [order.buyer_postal_code, order.buyer_city].filter(Boolean).join(" ")
    ]
      .filter(Boolean)
      .join(", ") || "—";

  await r.sendMail({
    from: mailFrom(),
    to,
    replyTo: order.buyer_email ?? replyTo(),
    subject: `Neue Bestellung · ${event.title} · ${order.buyer_name}`,
    html,
    text:
      `Neue Bestellung eingegangen.\n\n` +
      `Konzert: ${event.title}\n` +
      `Datum: ${event.dateLabel}\n` +
      `Besteller: ${order.buyer_name}\n` +
      `Zustellart: ${order.delivery_method === "box_office" ? "Abendkasse (Abholung am Konzerttag)" : "Postversand"}\n` +
      `Adresse: ${address}\n` +
      `Telefon: ${order.buyer_phone ?? "—"}\n` +
      `E-Mail: ${order.buyer_email ?? "—"}\n` +
      `Karten: ${quantityLabel}\n` +
      `Betrag: ${amount}\n` +
      `Bestellnummer: ${order.id}\n\n` +
      `Admin: ${adminUrl}\n`
  });
}

/**
 * An den Besteller: Zahlungseingang ist bestätigt.
 */
export async function sendPaymentConfirmedToCustomer(
  order: OrderRow,
  event: EventMeta
) {
  const r = smtpTransporter();
  if (!r) return;
  if (!order.buyer_email) return;

  const amount = formatEUR(order.amount_cents, "de");
  const html = layout(
    "Zahlung erhalten",
    `
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:500;margin:0 0 8px 0;color:#0A1033;">
      Wir haben Ihre Zahlung erhalten.
    </h1>
    <p style="font-size:15px;line-height:1.6;color:#333;">
      Vielen Dank, ${esc(order.buyer_name)}. Ihre Karten für ${esc(event.title)}
      sind verbindlich reserviert und werden Ihnen in Kürze per Post zugesandt.
    </p>

    <div style="margin:22px 0;padding:18px 20px;border:1px solid rgba(197,159,74,0.3);background:#FFFEFA;border-radius:10px;">
      <table style="width:100%;font-size:14px;color:#333;">
        <tr><td style="padding:3px 0;color:#777;width:140px;">Konzert</td><td>${esc(event.title)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Datum</td><td>${esc(event.dateLabel)}${event.time ? " · " + esc(event.time) : ""}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Ort</td><td>${esc(event.venue)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Karten</td><td>${order.quantity}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Betrag</td><td style="font-weight:600;">${amount}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Bestellnummer</td><td style="font-family:ui-monospace,Menlo,monospace;">${esc(order.id)}</td></tr>
      </table>
    </div>

    <p style="font-size:14px;color:#555;line-height:1.6;margin-top:24px;">
      Wir freuen uns auf Ihren Konzertbesuch.
    </p>
    `
  );

  await r.sendMail({
    from: mailFrom(),
    to: order.buyer_email,
    replyTo: replyTo(),
    subject: `Zahlung erhalten · „${event.title}"`,
    html,
    text:
      `Wir haben Ihre Zahlung erhalten.\n\n` +
      `Ihre Karten werden Ihnen in Kürze per Post zugesandt.\n\n` +
      `Konzert: ${event.title}\n` +
      `Datum: ${event.dateLabel}${event.time ? " · " + event.time : ""}\n` +
      `Ort: ${event.venue}\n` +
      `Karten: ${order.quantity}\n` +
      `Betrag: ${amount}\n` +
      `Bestellnummer: ${order.id}\n`
  });
}

/**
 * An den Besteller: Bestellung durch den Verein abgesagt.
 */
export async function sendOrderCancelledToCustomer(
  order: OrderRow,
  event: EventMeta
) {
  const r = smtpTransporter();
  if (!r) return;
  if (!order.buyer_email) return;

  const html = layout(
    "Bestellung abgesagt",
    `
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:500;margin:0 0 10px 0;color:#0A1033;">
      Ihre Bestellung wurde abgesagt.
    </h1>
    <p style="font-size:15px;line-height:1.6;color:#333;">
      Hallo ${esc(order.buyer_name)},<br>
      Ihre Bestellung für ${esc(event.title)} ist storniert. Falls Sie den
      Betrag bereits überwiesen haben, melden Sie sich bitte kurz bei uns,
      damit wir die Rückerstattung veranlassen können.
    </p>

    <div style="margin:20px 0;padding:16px 20px;border:1px solid rgba(197,159,74,0.3);background:#FFFEFA;border-radius:10px;">
      <table style="width:100%;font-size:14px;color:#333;">
        <tr><td style="padding:3px 0;color:#777;width:140px;">Konzert</td><td>${esc(event.title)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Datum</td><td>${esc(event.dateLabel)}</td></tr>
        <tr><td style="padding:3px 0;color:#777;">Bestellnummer</td><td style="font-family:ui-monospace,Menlo,monospace;">${esc(order.id)}</td></tr>
      </table>
    </div>

    <p style="font-size:14px;color:#555;line-height:1.6;">
      Wir freuen uns, Sie zu einem anderen Konzert bei uns begrüßen zu dürfen.
    </p>
    `
  );

  await r.sendMail({
    from: mailFrom(),
    to: order.buyer_email,
    replyTo: replyTo(),
    subject: `Bestellung abgesagt · „${event.title}"`,
    html,
    text:
      `Ihre Bestellung wurde abgesagt.\n\n` +
      `Konzert: ${event.title}\n` +
      `Datum: ${event.dateLabel}\n` +
      `Bestellnummer: ${order.id}\n\n` +
      `Falls Sie bereits überwiesen haben, melden Sie sich bitte kurz, damit ` +
      `wir die Rückerstattung veranlassen können.\n`
  });
}
