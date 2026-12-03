// DeepL-basierte Übersetzung DE → EN für Content, der im Admin gespeichert
// oder im Bestand nachgezogen wird. Nutzt automatisch die Free- bzw. Pro-
// Endpoint-URL anhand der Key-Suffix-Konvention (Free-Keys enden auf ":fx").
//
// Wenn kein DEEPL_API_KEY gesetzt ist, liefern alle Funktionen `null` zurück
// und die Aufrufer müssen damit umgehen (= EN bleibt leer, UI fällt auf DE
// zurück). So bricht nichts, wenn der Key temporär fehlt.

type DeepLResult = {
  translations: { detected_source_language: string; text: string }[];
};

const KEY = process.env.DEEPL_API_KEY ?? "";

function endpoint(): string {
  return KEY.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";
}

export function translationAvailable(): boolean {
  return KEY.length > 0;
}

async function callDeepL(
  texts: string[],
  tagHandling: "html" | null
): Promise<string[] | null> {
  if (!KEY) return null;
  if (texts.length === 0) return [];

  const params = new URLSearchParams();
  for (const t of texts) params.append("text", t);
  params.set("source_lang", "DE");
  params.set("target_lang", "EN-GB");
  params.set("preserve_formatting", "1");
  if (tagHandling) params.set("tag_handling", tagHandling);

  const res = await fetch(endpoint(), {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${KEY}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params.toString()
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`DeepL ${res.status}: ${detail.slice(0, 200)}`);
  }
  const data = (await res.json()) as DeepLResult;
  return data.translations.map((t) => t.text);
}

/**
 * Übersetzt kurzen Fließtext DE → EN. Für Titel, Exzerpte, Kategorien.
 * Null-Rückgabe = kein Key oder leerer Input.
 */
export async function translateText(text: string | null | undefined): Promise<string | null> {
  if (!text || !text.trim()) return null;
  const out = await callDeepL([text], null);
  return out?.[0] ?? null;
}

/**
 * Übersetzt HTML-Body DE → EN. DeepL erhält Tag-Struktur (p, br, h2, strong,
 * em, a-href usw.), nur Textknoten werden übersetzt.
 */
export async function translateHtml(html: string | null | undefined): Promise<string | null> {
  if (!html || !html.trim()) return null;
  const out = await callDeepL([html], "html");
  return out?.[0] ?? null;
}

/**
 * Parallele Batch-Übersetzung. Faltet n Texte in einen DeepL-Request, der bis
 * zu 50 Einzelstrings zulässt. Für den Erst-Import.
 */
export async function translateBatch(
  texts: string[],
  mode: "text" | "html" = "text"
): Promise<string[] | null> {
  if (!KEY) return null;
  if (texts.length === 0) return [];
  // DeepL erlaubt bis 50 texte pro Request und 128 KiB total.
  const out: string[] = [];
  const CHUNK = 25;
  for (let i = 0; i < texts.length; i += CHUNK) {
    const slice = texts.slice(i, i + CHUNK);
    const res = await callDeepL(slice, mode === "html" ? "html" : null);
    if (!res) return null;
    out.push(...res);
  }
  return out;
}
