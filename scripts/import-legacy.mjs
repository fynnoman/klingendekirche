// Importiert die Inhalte von www.klingende-kirche.de in die Neon-DB:
//   - 12 Galerie-Beiträge (galerie_detail.php?cid=…)  → galleries + gallery_images
//   - ~95 Archiv-Einträge (archiv_detail.php?cid=…)   → events (archived=true)
//
// Alle Bilder werden nach public/images/legacy/<gal_|arc_><cid>/ heruntergeladen
// und als /images/legacy/… referenziert. Idempotent: upsert per Slug-ID.
//
// Nutzung:
//   node --env-file=.env.local scripts/import-legacy.mjs
//
import { neon } from "@neondatabase/serverless";
import { mkdir, writeFile, access } from "node:fs/promises";
import { constants as FS } from "node:fs";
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

// ---------------------------------------------------------------------------
// HTTP + file helpers
// ---------------------------------------------------------------------------

async function fileExists(p) {
  try {
    await access(p, FS.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function fetchText(u) {
  const r = await fetch(u, {
    headers: { "User-Agent": "KK-Legacy-Import/1.0" }
  });
  if (!r.ok) throw new Error(`fetch ${u} → ${r.status}`);
  return await r.text();
}

async function fetchBinary(u) {
  const r = await fetch(u, {
    headers: { "User-Agent": "KK-Legacy-Import/1.0" }
  });
  if (!r.ok) throw new Error(`fetch ${u} → ${r.status}`);
  const ab = await r.arrayBuffer();
  return Buffer.from(ab);
}

async function downloadOnce(remote, localAbs) {
  if (await fileExists(localAbs)) return;
  await mkdir(path.dirname(localAbs), { recursive: true });
  const buf = await fetchBinary(remote);
  await writeFile(localAbs, buf);
}

// ---------------------------------------------------------------------------
// HTML decode + parse helpers
// ---------------------------------------------------------------------------

function decodeEntities(s) {
  if (!s) return "";
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&auml;/g, "ä")
    .replace(/&ouml;/g, "ö")
    .replace(/&uuml;/g, "ü")
    .replace(/&Auml;/g, "Ä")
    .replace(/&Ouml;/g, "Ö")
    .replace(/&Uuml;/g, "Ü")
    .replace(/&szlig;/g, "ß")
    .replace(/&bdquo;/g, "„")
    .replace(/&ldquo;/g, "“")
    .replace(/&rdquo;/g, "”")
    .replace(/&lsquo;/g, "‘")
    .replace(/&rsquo;/g, "’")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&hellip;/g, "…")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&raquo;/g, "»")
    .replace(/&laquo;/g, "«")
    .replace(/&bull;/g, "•")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) =>
      String.fromCharCode(parseInt(n, 16))
    );
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

function slugify(s) {
  return decodeEntities(s)
    .toLowerCase()
    .replace(/[äöüß]/g, (m) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" }[m] || m))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 72);
}

const DE_MONTH = {
  januar: 1, februar: 2, märz: 3, maerz: 3, april: 4, mai: 5, juni: 6,
  juli: 7, august: 8, september: 9, oktober: 10, november: 11, dezember: 12
};

function parseDeDate(raw) {
  // Numeric forms first
  const sNum = raw.replace(/\s/g, "");
  let m = sNum.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) return toIso(m[1], m[2], m[3]);
  m = sNum.match(/^(\d{1,2})-\d{1,2}\.(\d{1,2})\.(\d{2,4})$/);
  if (m) return toIso(m[1], m[2], m[3]);
  m = sNum.match(/^(\d{1,2})\.?-\d{1,2}\.(\d{1,2})\.(\d{2,4})$/);
  if (m) return toIso(m[1], m[2], m[3]);
  m = sNum.match(/^(\d{1,2})\.(\d{1,2})-\d{1,2}\.\d{1,2}\.(\d{2,4})$/);
  if (m) return toIso(m[1], m[2], m[3]);
  m = sNum.match(/^(\d{1,2})\.(\d{4})$/);
  if (m) return toIso("01", m[1], m[2]);
  m = sNum.match(/^(\d{4})$/);
  if (m) return `${m[1]}-01-01`;

  // German month names: "14. Mai 2020", "25.-27. Juni 2015", "Juni 2014"
  const s = raw.trim().toLowerCase();
  m = s.match(/^(\d{1,2})\.\s*(januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\s+(\d{4})$/);
  if (m) return toIso(m[1], String(DE_MONTH[m[2]]), m[3]);
  m = s.match(/^(\d{1,2})\.?\s*[-–]\s*\d{1,2}\.\s*(januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\s+(\d{4})$/);
  if (m) return toIso(m[1], String(DE_MONTH[m[2]]), m[3]);
  m = s.match(/^(januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\s+(\d{4})$/);
  if (m) return toIso("01", String(DE_MONTH[m[1]]), m[2]);
  return null;
}

function toIso(dd, mm, yy) {
  let year = Number(yy);
  if (year < 100) year = year < 50 ? 2000 + year : 1900 + year;
  const d = String(Number(dd)).padStart(2, "0");
  const m = String(Number(mm)).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function classifyCategory(title) {
  const t = (title || "").toLowerCase();
  if (/nachruf|trauert|verstorben|vereinsinform|aktuelle vereinsinformation|generalversammlung|festivalbuch|festakt|ergebnis des|preisträger und jury|danke für|königin braucht|bundesverdienst|gregoriusorden|auszeichnung|kirchenmusikpreis|kompositionswettbewerb\b/.test(t))
    return "Besonderes";
  if (/lesung|autorenlesung|vortrag|dichterlesung/.test(t))
    return "Vortrag";
  if (/orgelkonzert|orgelakademie|orgelnacht|orgelkundefahrt|orgel-kompositions|orgel-fahrrad|organist/.test(t))
    return "Orgel";
  if (/chor\b|chorkonzert|chöre|domspatzen|kammerchor|männerchor|frauenchor|chorgemeinschaft|mädchenchor|knabenchor/.test(t))
    return "Chor";
  return "Konzert";
}

// ---------------------------------------------------------------------------
// Gallery detail parser
// ---------------------------------------------------------------------------

function parseGalleryDetail(html) {
  const h1 = html.match(/<h1>([\s\S]*?)<\/h1>/);
  const title = h1 ? stripTags(h1[1]) : "Beitrag";

  // Full-size image refs: <a href="upload/FILE.jpg" class="group1" title="CAPTION">
  const imgRe =
    /<a\s+href="(upload\/[^"]+\.(?:jpg|jpeg|png|webp|gif))"[^>]*(?:class="group1")?[^>]*(?:title="([^"]*)")?[^>]*>/gi;
  const imgs = [];
  const seen = new Set();
  let m;
  while ((m = imgRe.exec(html))) {
    const filePath = m[1];
    const caption = decodeEntities(m[2] ?? "");
    if (seen.has(filePath)) continue;
    seen.add(filePath);
    imgs.push({ remote: `${BASE}/${filePath}`, caption, filename: path.basename(filePath) });
  }

  // Body paragraphs — collect <p>...</p> that appear before the "Zurück zur Galerieübersicht" footer link
  const endIdx = html.indexOf('Zurück zur Galerie');
  const slice = endIdx > 0 ? html.slice(0, endIdx) : html;
  const paras = [];
  const pRe = /<p>([\s\S]*?)<\/p>/gi;
  while ((m = pRe.exec(slice))) {
    const inner = m[1]
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?span[^>]*>/gi, "")
      .trim();
    const text = decodeEntities(inner).replace(/<[^>]+>/g, "").trim();
    if (text.length < 20) continue;
    paras.push(text);
  }
  const bodyHtml = paras
    .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
    .join("\n");
  const excerpt = paras.length > 0 ? paras[0].slice(0, 220).replace(/\s+/g, " ").trim() : null;

  // Date from title (if present like "DD.MM.YY") — else scan body for a German date
  let date = null;
  const dateMatch = title.match(/\b(\d{1,2}[.\-]\d{1,2}[.\-]\d{2,4})\b/);
  if (dateMatch) date = parseDeDate(dateMatch[1]);
  if (!date) {
    const plain = paras.join(" ");
    // "18. Oktober 2026", "14. Juni 2026"
    let bm = plain.match(/\b(\d{1,2})\.\s*(Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+(20\d{2})\b/);
    if (bm) date = parseDeDate(`${bm[1]}. ${bm[2]} ${bm[3]}`);
    if (!date) {
      // "18.10.2026" or "18.10.26"
      bm = plain.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/);
      if (bm) date = toIso(bm[1], bm[2], bm[3]);
    }
    if (!date) {
      // "Oktober 2026" → Monatsersten
      bm = plain.match(/\b(Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+(20\d{2})\b/);
      if (bm) date = parseDeDate(`${bm[1]} ${bm[2]}`);
    }
  }

  return { title, excerpt, bodyHtml, images: imgs, date };
}

// ---------------------------------------------------------------------------
// Archive index parser → list of entries with cid + date + title + preview
// ---------------------------------------------------------------------------

function parseArchiveIndex(html) {
  // Split by year accordion headings
  const re =
    /<div class="accordion[^"]*"[^>]*>[\s\S]*?Fotogalerien (\d{4})\s*<\/div>([\s\S]*?)(?=<div class="accordion|<\/body>)/g;
  const out = [];
  let m;
  while ((m = re.exec(html))) {
    const yearFallback = Number(m[1]);
    const block = m[2];

    // Each entry: onclick="…cid=NNN'" … <strong>DATE -> TITLE</strong><br/>EXCERPT
    const entryRe =
      /onclick="document\.location\.href='archiv_detail\.php\?cid=(\d+)'"[\s\S]*?<p>\s*<strong>([\s\S]*?)<\/strong>([\s\S]*?)<\/p>[\s\S]*?(?:<img\s+src="thumbnail\/show_image\.php\?filename=\.\.\/(upload\/[^"&]+)[^"]*"[^>]*>)?/g;
    let e;
    while ((e = entryRe.exec(block))) {
      const cid = Number(e[1]);
      const strong = decodeEntities(e[2]).replace(/<[^>]+>/g, "").trim();
      const rest = e[3]
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .trim();
      const excerpt = decodeEntities(rest)
        .replace(/\s+\.{3}$/, "")
        .replace(/\s+/g, " ")
        .trim();
      const thumbRel = e[4] ? decodeURIComponent(e[4]) : null;

      // Strong looks like "10.11.25 -> Title" OR just "Title"
      let date = null;
      let title = strong;
      const dt = strong.match(/^([0-9.\- ]+?)\s*(?:->|→)\s*(.+)$/);
      if (dt) {
        date = parseDeDate(dt[1].trim());
        title = dt[2].trim();
      } else {
        date = `${yearFallback}-01-01`;
      }
      if (!date) date = `${yearFallback}-01-01`;

      out.push({
        cid,
        year: yearFallback,
        date,
        title,
        excerpt,
        coverRel: thumbRel // e.g. "upload/foo.jpg"
      });
    }
  }
  return out;
}

function parseArchiveDetail(html) {
  const h1 = html.match(/<h1>([\s\S]*?)<\/h1>/);
  const titleRaw = h1 ? stripTags(h1[1]) : "";
  // Images
  const imgs = [];
  const imgRe =
    /<a\s+href="(upload\/[^"]+\.(?:jpg|jpeg|png|webp|gif))"[^>]*(?:title="([^"]*)")?[^>]*>/gi;
  let m;
  const seen = new Set();
  while ((m = imgRe.exec(html))) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    imgs.push({
      remote: `${BASE}/${m[1]}`,
      caption: decodeEntities(m[2] ?? ""),
      filename: path.basename(m[1])
    });
  }
  // Body
  const endIdx = html.indexOf("Zurück zur Übersicht");
  const slice = endIdx > 0 ? html.slice(0, endIdx) : html;
  const paras = [];
  const pRe = /<p>([\s\S]*?)<\/p>/gi;
  while ((m = pRe.exec(slice))) {
    const inner = m[1]
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?span[^>]*>/gi, "")
      .replace(/<\/?strong[^>]*>/gi, "")
      .replace(/<\/?em[^>]*>/gi, "")
      .trim();
    const text = decodeEntities(inner).replace(/<[^>]+>/g, "").trim();
    if (text.length < 20) continue;
    paras.push(text);
  }
  const bodyHtml = paras
    .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
    .join("\n");

  return { titleRaw, bodyHtml, images: imgs };
}

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

const GALLERY_CIDS = [134, 135, 139, 142, 143, 144, 146, 147, 149, 151, 152, 153];

async function importGalleries() {
  console.log("── Galerien importieren ──");
  // Fetch index once for cover image mapping
  const indexHtml = await fetchText(`${BASE}/galerien.php`);
  // Map cid → cover thumbnail filename from index
  const coverMap = new Map();
  const idxEntry =
    /galerie_detail\.php\?cid=(\d+)[\s\S]*?filename=\.\.\/(upload\/[^"&]+)/g;
  let m;
  while ((m = idxEntry.exec(indexHtml))) {
    const cid = Number(m[1]);
    if (!coverMap.has(cid)) coverMap.set(cid, decodeURIComponent(m[2]));
  }

  let sortOrder = 0;
  for (const cid of GALLERY_CIDS) {
    const html = await fetchText(`${BASE}/galerie_detail.php?cid=${cid}`);
    const g = parseGalleryDetail(html);
    const id = `legacy-${cid}-${slugify(g.title)}`;
    const folderAbs = path.join(PUBLIC_DIR, `gal_${cid}`);

    // Download cover + gallery images
    const coverRel = coverMap.get(cid);
    let coverPublic = null;
    if (coverRel) {
      const fname = path.basename(coverRel);
      const absFile = path.join(folderAbs, fname);
      try {
        await downloadOnce(`${BASE}/${coverRel}`, absFile);
        coverPublic = `/images/legacy/gal_${cid}/${fname}`;
      } catch (e) {
        console.warn(`  cover fail cid=${cid}: ${e.message}`);
      }
    }

    const dbImages = [];
    for (let i = 0; i < g.images.length; i++) {
      const img = g.images[i];
      const absFile = path.join(folderAbs, img.filename);
      try {
        await downloadOnce(img.remote, absFile);
        dbImages.push({
          url: `/images/legacy/gal_${cid}/${img.filename}`,
          caption: img.caption || null,
          sort: i
        });
      } catch (e) {
        console.warn(`  img fail cid=${cid} ${img.filename}: ${e.message}`);
      }
    }
    // Fall back to first gallery image as cover if none
    if (!coverPublic && dbImages.length > 0) coverPublic = dbImages[0].url;

    // Upsert gallery
    await sql`
      INSERT INTO galleries (
        id, title_de, excerpt_de, body_de, cover_url, date, sort_order, archived
      ) VALUES (
        ${id}, ${g.title}, ${g.excerpt}, ${g.bodyHtml}, ${coverPublic},
        ${g.date}, ${sortOrder}, FALSE
      )
      ON CONFLICT (id) DO UPDATE SET
        title_de   = EXCLUDED.title_de,
        excerpt_de = EXCLUDED.excerpt_de,
        body_de    = EXCLUDED.body_de,
        cover_url  = EXCLUDED.cover_url,
        date       = EXCLUDED.date,
        sort_order = EXCLUDED.sort_order,
        updated_at = NOW()
    `;
    // Replace images
    await sql`DELETE FROM gallery_images WHERE gallery_id = ${id}`;
    for (const img of dbImages) {
      await sql`
        INSERT INTO gallery_images (gallery_id, image_url, caption_de, sort_order)
        VALUES (${id}, ${img.url}, ${img.caption}, ${img.sort})
      `;
    }
    sortOrder++;
    console.log(`  ✓ cid=${cid} "${g.title.slice(0, 60)}" (${dbImages.length} Bilder)`);
  }
}

async function importArchive() {
  console.log("── Archiv importieren ──");
  const html = await fetchText(`${BASE}/archiv.php`);
  const entries = parseArchiveIndex(html);
  console.log(`  ${entries.length} Index-Einträge erkannt`);

  let ok = 0;
  let fail = 0;
  for (const entry of entries) {
    try {
      // Detail fetch
      const dHtml = await fetchText(
        `${BASE}/archiv_detail.php?cid=${entry.cid}`
      );
      const d = parseArchiveDetail(dHtml);

      // Final title/body/date
      let title = entry.title;
      let date = entry.date;
      if (d.titleRaw) {
        const parts = d.titleRaw.match(/^([0-9.\- ]+(?:\s*(?:Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4})?|(?:Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4})\s*(?:->|→)\s*(.+)$/i);
        if (parts) {
          const maybe = parseDeDate(parts[1].trim());
          if (maybe) date = maybe;
          title = parts[2].trim();
        } else {
          title = d.titleRaw;
        }
      }
      if (!date) date = `${entry.year}-01-01`;

      const bodyDescription = d.bodyHtml
        ? stripTags(d.bodyHtml).slice(0, 10000)
        : entry.excerpt;
      const id = `legacy-arc-${entry.cid}-${slugify(title)}`;

      const folderAbs = path.join(PUBLIC_DIR, `arc_${entry.cid}`);
      let coverPublic = null;
      // cover from index thumb
      if (entry.coverRel) {
        const fname = path.basename(entry.coverRel);
        const absFile = path.join(folderAbs, fname);
        try {
          await downloadOnce(`${BASE}/${entry.coverRel}`, absFile);
          coverPublic = `/images/legacy/arc_${entry.cid}/${fname}`;
        } catch {}
      }
      // download detail images too (for completeness)
      for (const img of d.images.slice(0, 20)) {
        const absFile = path.join(folderAbs, img.filename);
        try {
          await downloadOnce(img.remote, absFile);
          if (!coverPublic) {
            coverPublic = `/images/legacy/arc_${entry.cid}/${img.filename}`;
          }
        } catch {}
      }

      const category = classifyCategory(title);
      await sql`
        INSERT INTO events (
          id, title_de, date, venue_de, description_de, category,
          image_url, price_cents, capacity, sale_active, highlight, archived
        ) VALUES (
          ${id}, ${title}, ${date},
          ${"Pfarrkirche St. Crispinus und Crispinianus, Saarlouis-Lisdorf"},
          ${bodyDescription || entry.excerpt || ""}, ${category},
          ${coverPublic}, 0, 0, FALSE, FALSE, TRUE
        )
        ON CONFLICT (id) DO UPDATE SET
          title_de       = EXCLUDED.title_de,
          date           = EXCLUDED.date,
          description_de = EXCLUDED.description_de,
          category       = EXCLUDED.category,
          image_url      = EXCLUDED.image_url,
          archived       = TRUE,
          updated_at     = NOW()
      `;
      ok++;
      if (ok % 10 === 0) console.log(`  … ${ok}/${entries.length}`);
    } catch (e) {
      fail++;
      console.warn(`  × cid=${entry.cid} failed: ${e.message}`);
    }
  }
  console.log(`  Fertig: ${ok} ok, ${fail} fehlgeschlagen`);
}

// ---------------------------------------------------------------------------

async function main() {
  await mkdir(PUBLIC_DIR, { recursive: true });
  const mode = process.argv[2];
  if (mode === "galleries") {
    await importGalleries();
  } else if (mode === "archive") {
    await importArchive();
  } else {
    await importGalleries();
    await importArchive();
  }

  // Counts
  const [gc] = await sql`SELECT COUNT(*)::int AS c FROM galleries WHERE id LIKE 'legacy-%'`;
  const [ic] = await sql`SELECT COUNT(*)::int AS c FROM gallery_images WHERE gallery_id LIKE 'legacy-%'`;
  const [ec] = await sql`SELECT COUNT(*)::int AS c FROM events WHERE id LIKE 'legacy-arc-%'`;
  console.log("────────────────────────────");
  console.log(`galleries (legacy):      ${gc.c}`);
  console.log(`gallery_images (legacy): ${ic.c}`);
  console.log(`archive events (legacy): ${ec.c}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
