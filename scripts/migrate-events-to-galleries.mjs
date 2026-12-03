// Migriert alle legacy-arc-% Archiv-Events in die galleries-Tabelle.
// Grund: Konzept ist "Galerien laufendes Jahr → Archiv vergangene Jahre"
// aus derselben Quelle (galleries). Events bleibt nur für Termine/Tickets.
//
// Schritte pro Event:
//   1. Detail-HTML von klingende-kirche.de neu laden (Body als HTML halten)
//   2. INSERT/UPDATE galleries (id = alter event-slug, gleiche Daten)
//   3. gallery_images aus public/images/legacy/arc_<cid>/ aufbauen
//   4. DELETE events-Row
//
// Nutzung:
//   node --env-file=.env.local scripts/migrate-events-to-galleries.mjs
//
import { neon } from "@neondatabase/serverless";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(PROJECT_ROOT, "public", "images", "legacy");

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL nicht gesetzt.");
  process.exit(1);
}
const sql = neon(url);

const BASE = "https://www.klingende-kirche.de";

function decodeEntities(s) {
  if (!s) return "";
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&auml;/g, "ä").replace(/&ouml;/g, "ö").replace(/&uuml;/g, "ü")
    .replace(/&Auml;/g, "Ä").replace(/&Ouml;/g, "Ö").replace(/&Uuml;/g, "Ü")
    .replace(/&szlig;/g, "ß")
    .replace(/&bdquo;/g, "„").replace(/&ldquo;/g, "“").replace(/&rdquo;/g, "”")
    .replace(/&lsquo;/g, "‘").replace(/&rsquo;/g, "’")
    .replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&hellip;/g, "…")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&raquo;/g, "»").replace(/&laquo;/g, "«").replace(/&bull;/g, "•")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) =>
      String.fromCharCode(parseInt(n, 16))
    );
}

async function fetchText(u) {
  const r = await fetch(u, {
    headers: { "User-Agent": "KK-Legacy-Migrate/1.0" }
  });
  if (!r.ok) throw new Error(`fetch ${u} → ${r.status}`);
  return await r.text();
}

function parseArchiveBody(html) {
  const endIdx = html.indexOf("Zurück zur Übersicht");
  const slice = endIdx > 0 ? html.slice(0, endIdx) : html;
  const paras = [];
  const pRe = /<p>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = pRe.exec(slice))) {
    let inner = m[1]
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?span[^>]*>/gi, "")
      .trim();
    // keep plain text for safety; wrap in <p> below
    const text = decodeEntities(inner).replace(/<[^>]+>/g, "").trim();
    if (text.length < 20) continue;
    paras.push(text);
  }
  return paras
    .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
    .join("\n");
}

async function main() {
  const events = await sql`
    SELECT id, title_de, date, description_de, image_url, category
    FROM events
    WHERE id LIKE 'legacy-arc-%'
    ORDER BY date DESC
  `;
  console.log(`${events.length} Archiv-Events zur Migration`);

  let sortOrder = 10_000; // weit genug weg vom galleries sort_order
  let ok = 0;
  let failed = 0;

  for (const e of events) {
    try {
      const cidMatch = e.id.match(/^legacy-arc-(\d+)-/);
      if (!cidMatch) {
        console.warn(`  × ${e.id} hat keine cid`);
        failed++;
        continue;
      }
      const cid = cidMatch[1];

      // Fetch detail HTML and parse body as paragraphs
      let bodyHtml = "";
      try {
        const html = await fetchText(`${BASE}/archiv_detail.php?cid=${cid}`);
        bodyHtml = parseArchiveBody(html);
      } catch (err) {
        console.warn(`  cid=${cid} body-fetch fail (${err.message}), fallback plain text`);
      }
      if (!bodyHtml && e.description_de) {
        // Fallback: alten plain text als Paragraph einpacken
        const text = String(e.description_de).replace(/\s+/g, " ").trim();
        if (text) bodyHtml = `<p>${text}</p>`;
      }

      const dateIso =
        e.date instanceof Date ? e.date.toISOString().slice(0, 10) : String(e.date).slice(0, 10);

      // Exzerpt (erste 220 Zeichen aus body plain)
      const plain = (bodyHtml || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      const excerpt = plain.slice(0, 220);

      // Upsert gallery
      await sql`
        INSERT INTO galleries (
          id, title_de, excerpt_de, body_de, cover_url, date, sort_order, archived
        ) VALUES (
          ${e.id}, ${e.title_de}, ${excerpt}, ${bodyHtml},
          ${e.image_url}, ${dateIso}, ${sortOrder}, FALSE
        )
        ON CONFLICT (id) DO UPDATE SET
          title_de   = EXCLUDED.title_de,
          excerpt_de = EXCLUDED.excerpt_de,
          body_de    = EXCLUDED.body_de,
          cover_url  = EXCLUDED.cover_url,
          date       = EXCLUDED.date,
          sort_order = EXCLUDED.sort_order,
          archived   = FALSE,
          updated_at = NOW()
      `;

      // Rebuild gallery_images from arc_<cid> folder
      const folder = path.join(PUBLIC_DIR, `arc_${cid}`);
      let files = [];
      try {
        files = (await readdir(folder))
          .filter((f) => /\.(jpe?g|png|webp|gif)$/i.test(f))
          .sort();
      } catch {}

      await sql`DELETE FROM gallery_images WHERE gallery_id = ${e.id}`;
      for (let i = 0; i < files.length; i++) {
        const url = `/images/legacy/arc_${cid}/${files[i]}`;
        await sql`
          INSERT INTO gallery_images (gallery_id, image_url, caption_de, sort_order)
          VALUES (${e.id}, ${url}, NULL, ${i})
        `;
      }

      // Drop the event row
      await sql`DELETE FROM events WHERE id = ${e.id}`;

      ok++;
      sortOrder++;
      if (ok % 10 === 0) console.log(`  … ${ok}/${events.length}`);
    } catch (err) {
      console.warn(`  × ${e.id}: ${err.message}`);
      failed++;
    }
  }

  const [gc] = await sql`SELECT COUNT(*)::int AS n FROM galleries`;
  const [ic] = await sql`SELECT COUNT(*)::int AS n FROM gallery_images`;
  const [ec] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE id LIKE 'legacy-arc-%'`;
  console.log("────────────────────────────");
  console.log(`Migration: ${ok} ok, ${failed} fehlgeschlagen`);
  console.log(`galleries total:      ${gc.n}`);
  console.log(`gallery_images total: ${ic.n}`);
  console.log(`events (legacy-arc):  ${ec.n} (sollte 0 sein)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
