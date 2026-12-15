// Säubert body_de-Felder bestimmter Galerien: wandelt <br/>\r<br/>-Ketten in
// echte Absätze um, entfernt vom User explizit genannte Zeilen, korrigiert
// Titel.
//
// Nutzung: node --env-file=.env.local scripts/clean-gallery-bodies.mjs

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL fehlt.");
  process.exit(1);
}
const sql = neon(url);

function cleanBody(html) {
  let s = html;
  // alle <br/>\r Varianten zu reinen <br/> normalisieren
  s = s.replace(/<br\s*\/?>/gi, "<br/>");
  s = s.replace(/\r/g, "");
  // Mehrere <br/> hintereinander → Absatztrennung
  s = s.replace(/(<br\/>){2,}/g, "</p>\n<p>");
  // Falls ein einzelnes <br/> am Ende eines Absatzes steht, weg
  s = s.replace(/<br\/>\s*<\/p>/g, "</p>");
  s = s.replace(/<p>\s*<br\/>/g, "<p>");
  // Leere Absätze entfernen
  s = s.replace(/<p>\s*<\/p>/g, "");
  // Doppelte Zeilenumbrüche normalisieren
  s = s.replace(/\n{2,}/g, "\n");
  return s.trim();
}

const EDITS = [
  {
    id: "legacy-143-gedenkkonzert-in-memoriam-thomas-daniel-schlee",
    // "Ein Abend des Erinnerns" als Lead erhalten, Rest normalisieren
    transform: (html) => cleanBody(html),
    excerpt:
      "Ein Abend des Erinnerns. Am 7. Mai 2026 versammelten sich die Menschen in der Kirche „St. Crispinus und St. Crispinianus“ in Saarlouis-Lisdorf, um an Dr. Thomas Daniel Schlee zu erinnern."
  },
  {
    id: "legacy-147-dritte-saarlouiser-orgel-fahrrad-runde-war-wieder-ein-voller-erfolg",
    transform: (html) => cleanBody(html),
    date: "2026-10-20"
  },
  {
    id: "legacy-144-ergebnis-des-11-internationalen-orgel-kompositions-wettbewerbs-saarlouis",
    transform: (html) =>
      cleanBody(
        html
          // explizite Zeile raus (auch wenn durch <br/>-Salat zerstückelt)
          .replace(
            /Mit engagierter Unterstützung des Kulturamtes der Kreisstadt Saarlouis[\s\S]*?weltweit etabliert\.?/,
            ""
          )
      )
  },
  {
    id: "legacy-146-eroeffnung-des-orgelsommers-im-landkreis-saarlouis-in-der-lisdorfer-kirc",
    transform: (html) => cleanBody(html),
    title_de:
      "Eröffnung des Orgelsommers 2026 im Landkreis Saarlouis in der Lisdorfer Kirche"
  },
  {
    id: "legacy-139-dichterlesung-mit-helga-koster",
    transform: (html) =>
      cleanBody(
        html
          // Ersten Absatz "ohne Leerzeilen" → den initialen <p>beeindruckende..</p><p>mit..</p> zusammenziehen
          .replace(
            /<p>Beindruckende Dichterlesung[\s\S]*?Schaubel<\/p>/,
            "<p>Beeindruckende Dichterlesung in der Lisdorfer Kirche mit der Autorin Helga Koster und Regionalkantor Markus Schaubel</p>"
          )
      ),
    excerpt:
      "Beeindruckende Dichterlesung in der Lisdorfer Kirche mit der Autorin Helga Koster und Regionalkantor Markus Schaubel"
  }
];

for (const e of EDITS) {
  const rows = await sql`SELECT body_de FROM galleries WHERE id = ${e.id}`;
  if (!rows.length) {
    console.log(`× ${e.id} – nicht gefunden`);
    continue;
  }
  const newBody = e.transform(rows[0].body_de);
  await sql`UPDATE galleries SET body_de = ${newBody}, updated_at = NOW() WHERE id = ${e.id}`;
  if (e.title_de) {
    await sql`UPDATE galleries SET title_de = ${e.title_de}, updated_at = NOW() WHERE id = ${e.id}`;
  }
  if (e.date) {
    await sql`UPDATE galleries SET date = ${e.date}, updated_at = NOW() WHERE id = ${e.id}`;
  }
  if (e.excerpt) {
    await sql`UPDATE galleries SET excerpt_de = ${e.excerpt}, updated_at = NOW() WHERE id = ${e.id}`;
  }
  console.log(`✓ ${e.id}`);
}

console.log("Fertig.");
