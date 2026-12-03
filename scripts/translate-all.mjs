// Einmaliger Batch-Lauf: Übersetzt alle Bestandsbeiträge (galleries, news,
// events, page_blocks, partners.note, board_members.role) von DE → EN,
// wo das EN-Feld leer ist. Idempotent: bereits übersetzte Felder bleiben.
//
// Nutzung:
//   node --env-file=.env.local scripts/translate-all.mjs
//
// Benötigt DEEPL_API_KEY in .env.local (Free-Keys enden auf ":fx").
//
import { neon } from "@neondatabase/serverless";

const dbUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("DATABASE_URL nicht gesetzt.");
  process.exit(1);
}
const KEY = process.env.DEEPL_API_KEY ?? "";
if (!KEY) {
  console.error("DEEPL_API_KEY nicht gesetzt in .env.local.");
  process.exit(1);
}

const sql = neon(dbUrl);
const endpoint = KEY.endsWith(":fx")
  ? "https://api-free.deepl.com/v2/translate"
  : "https://api.deepl.com/v2/translate";

async function deepl(texts, mode) {
  if (texts.length === 0) return [];
  const params = new URLSearchParams();
  for (const t of texts) params.append("text", t);
  params.set("source_lang", "DE");
  params.set("target_lang", "EN-GB");
  params.set("preserve_formatting", "1");
  if (mode === "html") params.set("tag_handling", "html");
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${KEY}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params.toString()
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`DeepL ${res.status}: ${detail.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.translations.map((t) => t.text);
}

async function translateChunked(texts, mode) {
  const out = [];
  const CHUNK = 25;
  for (let i = 0; i < texts.length; i += CHUNK) {
    const slice = texts.slice(i, i + CHUNK);
    const res = await deepl(slice, mode);
    out.push(...res);
  }
  return out;
}

// ---------- galleries + gallery_images ----------

async function translateGalleries() {
  console.log("── galleries ──");
  const rows = await sql`
    SELECT id, title_de, title_en, excerpt_de, excerpt_en, body_de, body_en
    FROM galleries
    ORDER BY date DESC NULLS LAST
  `;

  // collect work
  const titleJobs = [];
  const excerptJobs = [];
  const bodyJobs = [];
  for (const r of rows) {
    if (r.title_de && !r.title_en) titleJobs.push({ id: r.id, text: r.title_de });
    if (r.excerpt_de && !r.excerpt_en) excerptJobs.push({ id: r.id, text: r.excerpt_de });
    if (r.body_de && !r.body_en) bodyJobs.push({ id: r.id, text: r.body_de });
  }
  console.log(`  titles  : ${titleJobs.length}`);
  console.log(`  excerpts: ${excerptJobs.length}`);
  console.log(`  bodies  : ${bodyJobs.length}`);

  if (titleJobs.length) {
    const t = await translateChunked(titleJobs.map((j) => j.text), "text");
    for (let i = 0; i < titleJobs.length; i++) {
      await sql`UPDATE galleries SET title_en = ${t[i]}, updated_at = NOW() WHERE id = ${titleJobs[i].id}`;
    }
  }
  if (excerptJobs.length) {
    const t = await translateChunked(excerptJobs.map((j) => j.text), "text");
    for (let i = 0; i < excerptJobs.length; i++) {
      await sql`UPDATE galleries SET excerpt_en = ${t[i]}, updated_at = NOW() WHERE id = ${excerptJobs[i].id}`;
    }
  }
  if (bodyJobs.length) {
    // HTML-Mode, einzeln (manche Bodies sind groß)
    for (let i = 0; i < bodyJobs.length; i++) {
      const t = await deepl([bodyJobs[i].text], "html");
      await sql`UPDATE galleries SET body_en = ${t[0]}, updated_at = NOW() WHERE id = ${bodyJobs[i].id}`;
      if ((i + 1) % 10 === 0) console.log(`  body … ${i + 1}/${bodyJobs.length}`);
    }
  }

  // gallery_images captions
  const imgs = await sql`
    SELECT id, caption_de FROM gallery_images
    WHERE caption_de IS NOT NULL AND caption_de <> '' AND (caption_en IS NULL OR caption_en = '')
  `;
  console.log(`  image captions: ${imgs.length}`);
  if (imgs.length) {
    const t = await translateChunked(imgs.map((r) => r.caption_de), "text");
    for (let i = 0; i < imgs.length; i++) {
      await sql`UPDATE gallery_images SET caption_en = ${t[i]} WHERE id = ${imgs[i].id}`;
    }
  }
}

// ---------- news ----------

async function translateNews() {
  console.log("── news ──");
  const rows = await sql`SELECT id, title_de, title_en, excerpt_de, excerpt_en, body_de, body_en, category_de, category_en FROM news`;
  const titleJobs = [];
  const excerptJobs = [];
  const bodyJobs = [];
  const catJobs = [];
  for (const r of rows) {
    if (r.title_de && !r.title_en) titleJobs.push({ id: r.id, text: r.title_de });
    if (r.excerpt_de && !r.excerpt_en) excerptJobs.push({ id: r.id, text: r.excerpt_de });
    if (r.body_de && !r.body_en) bodyJobs.push({ id: r.id, text: r.body_de });
    if (r.category_de && !r.category_en) catJobs.push({ id: r.id, text: r.category_de });
  }
  console.log(`  titles  : ${titleJobs.length}`);
  console.log(`  excerpts: ${excerptJobs.length}`);
  console.log(`  bodies  : ${bodyJobs.length}`);
  console.log(`  cats    : ${catJobs.length}`);

  const run = async (jobs, col, mode) => {
    if (jobs.length === 0) return;
    const t = mode === "html"
      ? await Promise.all(jobs.map((j) => deepl([j.text], "html").then((x) => x[0])))
      : await translateChunked(jobs.map((j) => j.text), "text");
    for (let i = 0; i < jobs.length; i++) {
      await sql.query(
        `UPDATE news SET ${col} = $1, updated_at = NOW() WHERE id = $2`,
        [t[i], jobs[i].id]
      );
    }
  };
  await run(titleJobs, "title_en", "text");
  await run(excerptJobs, "excerpt_en", "text");
  await run(bodyJobs, "body_en", "html");
  await run(catJobs, "category_en", "text");
}

// ---------- events ----------

async function translateEvents() {
  console.log("── events ──");
  const rows = await sql`
    SELECT id, title_de, title_en, subtitle_de, subtitle_en,
           venue_de, venue_en, description_de, description_en
    FROM events
  `;
  const map = {
    title_en: [], subtitle_en: [], venue_en: [], description_en: []
  };
  for (const r of rows) {
    if (r.title_de && !r.title_en) map.title_en.push({ id: r.id, text: r.title_de });
    if (r.subtitle_de && !r.subtitle_en) map.subtitle_en.push({ id: r.id, text: r.subtitle_de });
    if (r.venue_de && !r.venue_en) map.venue_en.push({ id: r.id, text: r.venue_de });
    if (r.description_de && !r.description_en) map.description_en.push({ id: r.id, text: r.description_de });
  }
  for (const [col, jobs] of Object.entries(map)) {
    if (jobs.length === 0) continue;
    console.log(`  ${col}: ${jobs.length}`);
    const t = await translateChunked(jobs.map((j) => j.text), "text");
    for (let i = 0; i < jobs.length; i++) {
      await sql.query(
        `UPDATE events SET ${col} = $1, updated_at = NOW() WHERE id = $2`,
        [t[i], jobs[i].id]
      );
    }
  }
}

// ---------- page_blocks ----------

async function translateBlocks() {
  console.log("── page_blocks ──");
  const rows = await sql`SELECT key, body_de, body_en FROM page_blocks`;
  const jobs = rows.filter(
    (r) => r.body_de && (!r.body_en || r.body_en.trim() === "")
  );
  console.log(`  blocks: ${jobs.length}`);
  for (const j of jobs) {
    const t = await deepl([j.body_de], "html");
    await sql`UPDATE page_blocks SET body_en = ${t[0]}, updated_at = NOW() WHERE key = ${j.key}`;
  }
}

// ---------- partners + board_members ----------

async function translateMisc() {
  console.log("── partners / board ──");
  const partners = await sql`SELECT id, note_de, note_en, name_de, name_en FROM partners`;
  const pJobsNote = partners.filter((r) => r.note_de && !r.note_en);
  const pJobsName = partners.filter((r) => r.name_de && !r.name_en);
  if (pJobsNote.length) {
    const t = await translateChunked(pJobsNote.map((r) => r.note_de), "text");
    for (let i = 0; i < pJobsNote.length; i++) {
      await sql`UPDATE partners SET note_en = ${t[i]}, updated_at = NOW() WHERE id = ${pJobsNote[i].id}`;
    }
  }
  if (pJobsName.length) {
    const t = await translateChunked(pJobsName.map((r) => r.name_de), "text");
    for (let i = 0; i < pJobsName.length; i++) {
      await sql`UPDATE partners SET name_en = ${t[i]}, updated_at = NOW() WHERE id = ${pJobsName[i].id}`;
    }
  }

  const board = await sql`SELECT id, role_de, role_en FROM board_members`;
  const bJobs = board.filter((r) => r.role_de && !r.role_en);
  if (bJobs.length) {
    const t = await translateChunked(bJobs.map((r) => r.role_de), "text");
    for (let i = 0; i < bJobs.length; i++) {
      await sql`UPDATE board_members SET role_en = ${t[i]}, updated_at = NOW() WHERE id = ${bJobs[i].id}`;
    }
  }
  console.log(`  partners.note: ${pJobsNote.length}, partners.name: ${pJobsName.length}, board.role: ${bJobs.length}`);
}

async function main() {
  console.log(`DeepL endpoint: ${endpoint}`);
  await translateGalleries();
  await translateNews();
  await translateEvents();
  await translateBlocks();
  await translateMisc();
  console.log("────────────────────────────");
  console.log("Fertig.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
