// Ersetzt die Thumbnail-Downloads aus /images/archive-import/ durch die
// höheraufgelösten Original-Bilder aus /images/legacy/arc_N/.
// Für jede Gallery "legacy-arc-N-..." werden alle Bilder aus dem passenden
// arc_N Verzeichnis als gallery_images eingefügt (sortiert nach Dateiname).
// Captions werden aus dem Dateinamen generiert (sprechender Pfad).
//
// Nutzung: node --env-file=.env.local scripts/remap-legacy-images.mjs

import { neon } from "@neondatabase/serverless";
import { readdirSync, existsSync } from "node:fs";
import { basename } from "node:path";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
const sql = neon(url);
const pubDir = "/Users/fynnschulz/klingende-kirche_website/public";

function captionFromFilename(name) {
  // 01_die_ev_chorgemeinschaft_in_der_lisdorfer_klingenden_kirche.jpg
  // → Die ev chorgemeinschaft in der lisdorfer klingenden kirche
  let base = name.replace(/\.(jpg|jpeg|png|gif|webp)$/i, "");
  base = base.replace(/^\d+[-_]?/, ""); // 01_ oder 01-
  base = base.replace(/\(\d+\)$/, "").trim(); // (1)
  base = base.replace(/[_-]+/g, " ").trim();
  if (!base) return null;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

(async () => {
  const galleries = await sql`
    SELECT id FROM galleries
    WHERE id LIKE 'legacy-arc-%'
    ORDER BY id
  `;

  let okCount = 0;
  let missingCount = 0;
  const now = new Date().toISOString();

  for (const g of galleries) {
    const match = g.id.match(/^legacy-arc-(\d+)-/);
    if (!match) continue;
    const arcNum = match[1];
    const dir = `${pubDir}/images/legacy/arc_${arcNum}`;

    if (!existsSync(dir)) {
      missingCount++;
      console.log(`  ⚠ kein arc_${arcNum} dir für ${g.id}`);
      continue;
    }

    const files = readdirSync(dir)
      .filter((f) => /\.(jpg|jpeg|png|gif|webp)$/i.test(f))
      .filter((f) => !/\(1\)\./.test(f)) // Duplikate wie xyz(1).jpg weglassen
      .sort();

    if (files.length === 0) {
      missingCount++;
      console.log(`  ⚠ keine Bilder in arc_${arcNum}`);
      continue;
    }

    // Lösche alte gallery_images
    await sql`DELETE FROM gallery_images WHERE gallery_id = ${g.id}`;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const urlPath = `/images/legacy/arc_${arcNum}/${file}`;
      const caption = captionFromFilename(file);
      await sql`
        INSERT INTO gallery_images (gallery_id, image_url, caption_de, sort_order, created_at)
        VALUES (${g.id}, ${urlPath}, ${caption}, ${i}, ${now})
      `;
    }
    // Update cover_url
    const firstUrl = `/images/legacy/arc_${arcNum}/${files[0]}`;
    await sql`UPDATE galleries SET cover_url = ${firstUrl}, updated_at = ${now} WHERE id = ${g.id}`;
    okCount++;
    console.log(`  ✓ ${g.id} → ${files.length} Bilder aus arc_${arcNum}`);
  }
  console.log(`\nFertig. ${okCount} Galleries aktualisiert, ${missingCount} ohne Legacy-Verzeichnis.`);
})();
