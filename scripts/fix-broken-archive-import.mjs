// Behebt kaputte /images/archive-import/XXX.jpg Links in gallery_images und
// galleries.cover_url. Weil archive-import zwischenzeitlich entfernt wurde,
// zeigen diese URLs auf 404. Für jede Gallery mit ID "legacy-N-..." bzw.
// "legacy-arc-N-..." suchen wir im entsprechenden Verzeichnis
// /public/images/legacy/gal_N/ oder /public/images/legacy/arc_N/ nach den
// echten Bildern und ersetzen die kaputten Links.
//
// Nutzung: node --env-file=.env.local scripts/fix-broken-archive-import.mjs

import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL fehlt.");
  process.exit(1);
}
const sql = neon(url);

const LEGACY_DIR = path.resolve("public/images/legacy");

function dirForGallery(galleryId) {
  const mArc = galleryId.match(/^legacy-arc-(\d+)-/);
  if (mArc) return path.join(LEGACY_DIR, `arc_${mArc[1]}`);
  const mGal = galleryId.match(/^legacy-(\d+)-/);
  if (mGal) return path.join(LEGACY_DIR, `gal_${mGal[1]}`);
  return null;
}

function listImages(dir) {
  try {
    return fs
      .readdirSync(dir)
      .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
      .sort((a, b) => {
        // Plakat-Dateien zuerst, dann alles alphabetisch
        const aPlakat = /plakat/i.test(a) ? 0 : 1;
        const bPlakat = /plakat/i.test(b) ? 0 : 1;
        if (aPlakat !== bPlakat) return aPlakat - bPlakat;
        return a.localeCompare(b, "de");
      });
  } catch {
    return [];
  }
}

function captionFromFilename(file) {
  return file
    .replace(/\.[^.]+$/, "")
    .replace(/\(\d+\)/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

async function main() {
  // 1) Alle Galerien mit mindestens einem kaputten Bild sammeln (gallery_images)
  const brokenImg = await sql`
    SELECT DISTINCT gallery_id FROM gallery_images
    WHERE image_url LIKE '/images/archive-import/%'
  `;
  // 2) Alle Galerien mit kaputtem cover_url
  const brokenCover = await sql`
    SELECT id FROM galleries WHERE cover_url LIKE '/images/archive-import/%'
  `;

  const affected = new Set([
    ...brokenImg.map((r) => r.gallery_id),
    ...brokenCover.map((r) => r.id)
  ]);

  console.log(`Betroffene Galerien: ${affected.size}`);

  let totalReplaced = 0;
  let unmatched = [];

  for (const galleryId of affected) {
    const dir = dirForGallery(galleryId);
    if (!dir || !fs.existsSync(dir)) {
      unmatched.push({ galleryId, reason: `kein Verzeichnis ${dir}` });
      continue;
    }
    const files = listImages(dir);
    if (files.length === 0) {
      unmatched.push({ galleryId, reason: `Verzeichnis ${dir} leer` });
      continue;
    }

    const relDirUrl = "/" + path.relative("public", dir).replace(/\\/g, "/");

    // bestehende Bilder abholen (behalten nur die, die NICHT kaputt sind)
    const existing = await sql`
      SELECT image_url, caption_de, sort_order FROM gallery_images
      WHERE gallery_id = ${galleryId}
      ORDER BY sort_order ASC
    `;
    const keep = existing.filter(
      (r) => !String(r.image_url ?? "").startsWith("/images/archive-import/")
    );
    const keepUrls = new Set(keep.map((r) => r.image_url));

    // alle local gefundenen Dateien, die noch nicht in keep sind
    const newImages = files
      .map((f) => `${relDirUrl}/${f}`)
      .filter((u) => !keepUrls.has(u));

    // Final-Liste: keep behält seine Reihenfolge, newImages dahinter
    const finalList = [
      ...keep.map((r) => ({
        image_url: r.image_url,
        caption_de: r.caption_de ?? null
      })),
      ...newImages.map((u) => ({
        image_url: u,
        caption_de: captionFromFilename(u.split("/").pop())
      }))
    ];

    // DELETE alte, INSERT neue
    await sql`DELETE FROM gallery_images WHERE gallery_id = ${galleryId}`;
    for (let i = 0; i < finalList.length; i++) {
      const row = finalList[i];
      await sql`
        INSERT INTO gallery_images (gallery_id, image_url, caption_de, sort_order)
        VALUES (${galleryId}, ${row.image_url}, ${row.caption_de}, ${i})
      `;
    }

    // Cover setzen falls kaputt oder leer: nimm Plakat-Datei wenn vorhanden, sonst erstes
    const current = await sql`
      SELECT cover_url FROM galleries WHERE id = ${galleryId}
    `;
    const currentCover = current[0]?.cover_url ?? "";
    if (
      !currentCover ||
      currentCover.startsWith("/images/archive-import/")
    ) {
      const plakat = files.find((f) => /plakat/i.test(f));
      const chosen = plakat ?? files[0];
      const newCover = `${relDirUrl}/${chosen}`;
      await sql`
        UPDATE galleries SET cover_url = ${newCover}, updated_at = NOW()
        WHERE id = ${galleryId}
      `;
    }

    totalReplaced += finalList.length;
    console.log(
      `✓ ${galleryId}  →  ${finalList.length} Bilder aus ${path.relative("public", dir)}`
    );
  }

  console.log(`\nFertig. ${totalReplaced} Bilder insgesamt neu gesetzt.`);
  if (unmatched.length) {
    console.log(`\n⚠ ${unmatched.length} nicht behebbare:`);
    for (const u of unmatched) console.log(` - ${u.galleryId}  (${u.reason})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
