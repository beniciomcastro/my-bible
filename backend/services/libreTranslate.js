const LIBRE_URL = (process.env.LIBRETRANSLATE_URL || "http://libretranslate:5000").replace(/\/$/, "");
const DEFAULT_SOURCE = process.env.LIBRETRANSLATE_SOURCE || "auto";
const DEFAULT_TARGET = process.env.LIBRETRANSLATE_TARGET || "pt";
const REQUEST_DELAY_MS = Number(process.env.LIBRETRANSLATE_DELAY_MS || 250);

const TERM_PT = new Map(Object.entries({
  "god": "Deus", "gods": "deuses", "deity": "divindade", "divine": "divino",
  "lord": "Senhor", "master": "senhor/mestre", "jesus": "Jesus", "christ": "Cristo",
  "spirit": "espírito", "breath": "sopro/respiração", "wind": "vento",
  "love": "amor", "to love": "amar", "beloved": "amado",
  "sin": "pecado", "to sin": "pecar", "faith": "fé", "grace": "graça",
  "righteousness": "justiça", "life": "vida", "death": "morte", "world": "mundo",
  "word": "palavra", "flesh": "carne", "man": "homem", "woman": "mulher/esposa",
  "father": "pai", "son": "filho", "king": "rei", "kingdom": "reino",
  "heaven": "céu", "earth": "terra", "peace": "paz", "truth": "verdade",
  "way": "caminho", "light": "luz", "darkness": "trevas", "church": "igreja",
  "prayer": "oração", "covenant": "aliança", "prophet": "profeta", "angel": "anjo",
  "servant": "servo", "priest": "sacerdote", "salvation": "salvação", "wisdom": "sabedoria",
  "law": "lei", "commandment": "mandamento", "fear": "temor", "soul": "alma",
  "heart": "coração", "mercy": "misericórdia", "glory": "glória", "power": "poder",
  "name": "nome"
}));

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeEntities(value = "") {
  return String(value || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function stripHtml(value = "") {
  return decodeEntities(value)
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<ref=['\"][^'\"]+['\"]>/gi, "")
    .replace(/<\/ref>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function cleanTextForTranslation(value = "") {
  return stripHtml(value);
}

function normalize(value = "") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s/;-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanShortMeaning(value = "") {
  const clean = stripHtml(value)
    .replace(/\b\d+[a-z]?\d*\)?/gi, " ")
    .replace(/\b(Qal|Niphal|Piel|Pual|Hiphil|Hophal|Hithpael|LXX|cf|freq|chiefly|figuratively|anarth|article|participle)\b/gi, " ")
    .replace(/[()\[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean) return "";
  const parts = clean
    .split(/[;\n]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 4);
  return parts.join("; ");
}

function translateKnownGloss(gloss = "") {
  const raw = stripHtml(gloss).trim();
  if (!raw) return "";

  const pieces = raw.split(/[;,/]/).map((p) => p.trim()).filter(Boolean).slice(0, 4);
  const translated = pieces.map((piece) => TERM_PT.get(normalize(piece)) || null);

  if (translated.some(Boolean)) {
    return translated.map((item, index) => item || pieces[index]).join(" / ");
  }

  const key = normalize(raw);
  return TERM_PT.get(key) || "";
}

function extractFirstMeaningFromDefinition(definition = "") {
  const clean = stripHtml(definition);
  if (!clean) return "";

  // Prefer the beginning of numbered Strong definitions and remove subitems.
  const lines = clean
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^_+/, "").trim())
    .filter((line) => !/^(in LXX|cf\.|SYN\.|opp\.|dative|pl\.)/i.test(line));

  const useful = [];
  for (const line of lines) {
    let item = line
      .replace(/^\d+[a-z]?\d*\)?\s*/i, "")
      .replace(/^of\s+/i, "")
      .replace(/:\s*.*$/, "")
      .trim();

    if (!item || item.length < 3) continue;
    if (/^[A-Z][a-z]{2,}\.?\d+/i.test(item)) continue;
    useful.push(item);
    if (useful.length >= 3) break;
  }

  return useful.join("; ");
}

export function extractReferences(definition = "", limit = 24) {
  const refs = [];
  const html = String(definition || "");
  const refRegex = /<ref=['\"]([^'\"]+)['\"]>(.*?)<\/ref>/gi;
  let match;
  while ((match = refRegex.exec(html))) {
    const label = stripHtml(match[2] || match[1]).replace(/\s+/g, " ").trim();
    if (label && !refs.includes(label)) refs.push(label);
    if (refs.length >= limit) return refs;
  }

  const plain = stripHtml(html);
  const plainRegex = /\b(?:Gen|Exo|Lev|Num|Deu|Jos|Jdg|Rut|1Sa|2Sa|1Ki|2Ki|1Ch|2Ch|Ezr|Neh|Est|Job|Psa|Pro|Ecc|Sng|Isa|Jer|Lam|Eze|Dan|Hos|Joe|Amo|Oba|Jon|Mic|Nah|Hab|Zep|Hag|Zec|Mal|Mat|Mrk|Luk|Jhn|Act|Rom|1Co|2Co|Gal|Eph|Php|Col|1Th|2Th|1Ti|2Ti|Tit|Phm|Heb|Jas|1Pe|2Pe|1Jn|2Jn|3Jn|Jud|Rev)\.?\s*\d+[.:]\d+(?:[-,; ]*\d+)?/gi;
  while ((match = plainRegex.exec(plain))) {
    const label = match[0].trim();
    if (label && !refs.includes(label)) refs.push(label);
    if (refs.length >= limit) break;
  }
  return refs;
}

export async function translateLibre(text, options = {}) {
  const q = String(text || "").trim();
  if (!q) return "";

  const body = {
    q,
    source: options.source || DEFAULT_SOURCE,
    target: options.target || DEFAULT_TARGET,
    format: "text",
  };

  const response = await fetch(`${LIBRE_URL}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const msg = data?.error || data?.message || `LibreTranslate retornou HTTP ${response.status}`;
    throw new Error(msg);
  }

  await sleep(REQUEST_DELAY_MS);
  return String(data?.translatedText || "").trim();
}

export async function translateVersesWithLibre({ bookId, book, chapter, verses }) {
  if (!Array.isArray(verses) || !verses.length) {
    throw new Error("Capítulo sem versículos para traduzir.");
  }

  const translated = [];
  for (const verse of verses) {
    const text = await translateLibre(verse.text || "", { source: process.env.LIBRETRANSLATE_CHAPTER_SOURCE || DEFAULT_SOURCE });
    translated.push({ verse: Number(verse.verse), text: text || verse.text || "" });
  }

  return {
    ok: true,
    status: "ready",
    provider: "libretranslate",
    bookId: Number(bookId),
    book,
    chapter: Number(chapter),
    verses: translated,
    generatedAt: new Date().toISOString(),
  };
}

function contextualExplanation(significado = "", originalGloss = "", code = "") {
  const text = normalize(`${significado} ${originalGloss}`);

  const rules = [
    {
      test: /\b(son|filho|child|children)\b/,
      value: "Pode indicar um filho natural, descendente, herdeiro, discípulo ou alguém ligado a outra pessoa por relação espiritual. Quando aplicado a Deus ou a Cristo, o sentido deve ser lido pelo contexto do versículo."
    },
    {
      test: /\b(father|pai)\b/,
      value: "Pode indicar pai natural, antepassado, líder, origem de uma família ou Deus como Pai. O contexto mostra se a relação é familiar, espiritual ou de autoridade."
    },
    {
      test: /\b(spirit|espirito|espírito|breath|wind|sopro|vento)\b/,
      value: "Pode se referir ao Espírito de Deus, ao espírito humano, a um ser espiritual, ao fôlego/respiração ou ao vento. O sentido muda conforme o contexto."
    },
    {
      test: /\b(love|amor|amar|beloved|amado)\b/,
      value: "Pode falar de amor humano, amor familiar, amor entre pessoas ou amor de Deus. O tipo de amor precisa ser entendido pela frase em que a palavra aparece."
    },
    {
      test: /\b(god|deus|deuses|deity|divindade|lord|senhor)\b/,
      value: "Pode se referir ao Deus verdadeiro, a deuses falsos, autoridades ou seres espirituais, dependendo do contexto bíblico."
    },
    {
      test: /\b(man|homem|mankind|human|humano|woman|mulher)\b/,
      value: "Pode indicar uma pessoa específica, a humanidade em geral, homem ou mulher no sentido natural, conforme o contexto do versículo."
    },
    {
      test: /\b(sin|pecado|pecar)\b/,
      value: "Pode indicar pecado como erro moral, culpa, transgressão ou afastamento do caminho correto. O contexto mostra se fala do ato, da culpa ou da condição espiritual."
    },
    {
      test: /\b(word|palavra|logos)\b/,
      value: "Pode indicar palavra falada, mensagem, ensino, razão ou revelação. No Novo Testamento, em alguns contextos, pode apontar para Cristo como a Palavra."
    }
  ];

  return rules.find((rule) => rule.test.test(text))?.value || "";
}

function finalCleanMeaning(value = "") {
  return cleanShortMeaning(value)
    .replace(/\bpara pecado\b/gi, "pecar")
    .replace(/\bpara amar\b/gi, "amar")
    .replace(/\bpara Deus\b/gi, "Deus")
    .replace(/\s*;\s*/g, "; ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function translateStrongWithLibre(original) {
  if (!original?.code) throw new Error("Strong inválido.");

  const originalGloss = cleanTextForTranslation(original.gloss || "");
  const originalDefinition = cleanTextForTranslation(original.definition || "");
  const references = extractReferences(original.definition || original.preview || "", 18);

  let significado = translateKnownGloss(originalGloss);

  if (!significado) {
    const firstMeaning = cleanShortMeaning(extractFirstMeaningFromDefinition(original.definition || "") || originalGloss);
    if (firstMeaning) {
      try {
        significado = await translateLibre(firstMeaning, { source: "en" });
      } catch {
        significado = firstMeaning;
      }
    }
  }

  significado = finalCleanMeaning(significado || originalGloss || "Significado não disponível.");
  const explicacao = contextualExplanation(significado, originalGloss, original.code);

  return {
    schemaVersion: "strong-clean-v4",
    codigo: original.code,
    idioma: original.lang || (String(original.code).startsWith("H") ? "Hebraico" : "Grego"),
    original: original.original || "",
    transliteracao: original.translit || "",
    glossario_original: originalGloss,
    significado,
    explicacao,
    referencias: references,
    fonte_original: {
      gloss: originalGloss,
      definition: originalDefinition,
    },
    provider: "libretranslate",
    generatedAt: new Date().toISOString(),
  };
}
