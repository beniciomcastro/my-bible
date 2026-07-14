import { cleanStrongText, cleanTranslatedEntry } from "./cleanStrong.js";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

function getLanguage(code = "") {
  return String(code).toUpperCase().startsWith("H") ? "Hebraico" : "Grego";
}

const ENGLISH_WORDS = [
  "about", "above", "according", "act", "acts", "adam", "against", "all", "also", "among", "an", "and", "animal", "animals",
  "another", "any", "are", "as", "be", "bear", "being", "belong", "between", "born", "bring", "brother", "but", "by",
  "call", "called", "cause", "caused", "child", "children", "city", "clean", "come", "coming", "command", "concerning",
  "daughter", "day", "death", "defile", "deliver", "duty", "earth", "each", "especially", "every", "evil", "father", "female",
  "first", "for", "forfeit", "from", "give", "go", "goal", "god", "good", "great", "guilt", "hand", "have", "he", "heart",
  "heaven", "her", "his", "holy", "human", "incur", "in", "induce", "is", "jordan", "king", "land", "law", "life", "lord",
  "make", "man", "mankind", "married", "miss", "mother", "name", "noun", "of", "offering", "one", "opposite", "or", "path",
  "people", "penalty", "pronoun", "purify", "right", "righteousness", "sacrifice", "sin", "sin-offering", "son", "soul", "spirit",
  "the", "their", "to", "uncleanness", "valley", "verb", "way", "wife", "with", "woman", "wrong"
];

const ENGLISH_RE = new RegExp(`\\b(${ENGLISH_WORDS.join("|")})\\b`, "i");

function hasEnglish(text = "") {
  const clean = String(text || "").toLowerCase();
  return ENGLISH_RE.test(clean) || /\b[a-z]+-[a-z]+\b/i.test(clean);
}

export function entryHasEnglish(entry = {}) {
  const text = [
    entry.glossario,
    entry.definicao_curta,
    entry.uso_biblico,
    ...(Array.isArray(entry.sentidos) ? entry.sentidos : [])
  ].filter(Boolean).join(" ");
  return hasEnglish(text);
}

async function callGemini(prompt) {
  if (!GEMINI_API_KEY) {
    const error = new Error("GEMINI_API_KEY não configurada no .env.");
    error.status = 400;
    throw error;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, topP: 0.75, maxOutputTokens: 2200 }
    })
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error?.message || "Erro ao chamar Gemini.");
    error.status = response.status;
    throw error;
  }

  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n").trim();
  if (!text) {
    const error = new Error("Gemini não retornou texto.");
    error.status = 502;
    throw error;
  }
  return text;
}

export async function translateText({ text, targetLanguage = "Português", mode = "natural" }) {
  const cleanText = String(text || "").trim();
  const cleanLanguage = String(targetLanguage || "Português").trim();
  const cleanMode = String(mode || "natural").trim();

  if (!cleanText) {
    const error = new Error("Informe um texto para traduzir.");
    error.status = 400;
    throw error;
  }
  if (cleanText.length > 5000) {
    const error = new Error("Texto muito longo. Envie até 5.000 caracteres por vez.");
    error.status = 413;
    throw error;
  }

  const prompt = `Traduza o texto bíblico abaixo para ${cleanLanguage}.\nModo: ${cleanMode}.\nRegras:\n- preserve o sentido bíblico;\n- não adicione comentários fora da tradução;\n- mantenha nomes próprios reconhecíveis;\n- se houver referência bíblica, preserve-a.\n\nTexto:\n${cleanText}`;
  return { ok: true, targetLanguage: cleanLanguage, mode: cleanMode, translation: await callGemini(prompt) };
}

function extractJson(text = "") {
  const clean = String(text).replace(/^```json/i, "").replace(/^```/i, "").replace(/```$/i, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start >= 0 && end > start) return clean.slice(start, end + 1);
  return clean;
}

function parseTranslatedStrong(text = "") {
  const parsed = JSON.parse(extractJson(text));
  const entry = cleanTranslatedEntry(parsed);
  if (!entry.codigo || !entry.glossario || !entry.definicao_curta) {
    throw new Error("Resposta do Gemini incompleta.");
  }
  if (entryHasEnglish(entry)) {
    throw new Error("Resposta do Gemini ainda contém inglês.");
  }
  return entry;
}

function buildStrongPrompt(entry, previousText = "") {
  const code = entry.code || entry.codigo || entry.id || "";
  const payload = {
    codigo: code,
    idioma: entry.lang || entry.idioma || getLanguage(code),
    original: entry.original || "",
    transliteracao: entry.translit || entry.transliteracao || "",
    glossario_em_ingles: entry.gloss || entry.glossario || "",
    definicao_em_ingles: cleanStrongText(entry.definition || entry.definicao || "")
  };

  return `Você é um tradutor técnico de léxicos bíblicos Strong.\n\nTarefa: traduza TODO o verbete para português brasileiro claro.\n\nRegras obrigatórias:\n- Não deixe nenhuma palavra, frase ou expressão em inglês.\n- Traduza inclusive termos como: to, sin, miss, guilt, forfeit, offering, uncleanness, man, mankind, woman, wife, human being, city, valley, father of, son of, Qal, Piel, Hiphil.\n- Não misture inglês e português.\n- Não invente dados que não existam no verbete.\n- Preserve código Strong, palavra original e transliteração.\n- Se uma forma verbal hebraica/grega como Qal, Piel, Hiphil aparecer, mantenha o nome técnico, mas traduza a explicação.\n- Responda somente JSON válido, sem markdown.\n\nFormato exato:\n{\n  "codigo": "",\n  "idioma": "",\n  "original": "",\n  "transliteracao": "",\n  "glossario": "",\n  "definicao_curta": "",\n  "sentidos": [""],\n  "uso_biblico": ""\n}\n\n${previousText ? `A resposta anterior foi recusada porque ainda tinha inglês. Refaça 100% em português. Resposta anterior:\n${previousText}\n\n` : ""}Verbete original:\n${JSON.stringify(payload, null, 2)}`;
}

export async function translateStrongEntry(entry) {
  if (!GEMINI_API_KEY) {
    const error = new Error("Configure a GEMINI_API_KEY no .env para traduzir verbetes Strong.");
    error.status = 400;
    throw error;
  }

  let previousText = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const text = await callGemini(buildStrongPrompt(entry, previousText));
    try {
      return parseTranslatedStrong(text);
    } catch (error) {
      previousText = text;
      if (attempt === 2) {
        const finalError = new Error("O Gemini retornou o verbete ainda com inglês. Tente novamente em alguns segundos.");
        finalError.status = 502;
        throw finalError;
      }
    }
  }
}

export async function translateChapterText({ reference = "", verses = [] }) {
  const cleanReference = String(reference || "Capítulo atual").trim();
  const cleanVerses = Array.isArray(verses) ? verses : [];

  if (!cleanVerses.length) {
    const error = new Error("Nenhum versículo informado para tradução.");
    error.status = 400;
    throw error;
  }

  const text = cleanVerses.map((v) => `${Number(v.verse)}. ${String(v.text || "").trim()}`).join("\n");
  if (!GEMINI_API_KEY) {
    const error = new Error("GEMINI_API_KEY não configurada no .env.");
    error.status = 400;
    throw error;
  }

  const prompt = `Traduza para português claro e atual o capítulo bíblico abaixo.\nRegras:\n- preserve o sentido bíblico;\n- não adicione comentários;\n- mantenha a numeração dos versículos exatamente como chegou;\n- responda somente com linhas no formato "número. tradução".\n\nReferência: ${cleanReference}\n\n${text}`;

  const translatedText = await callGemini(prompt);
  const map = {};
  translatedText.split(/\n+/).forEach((line) => {
    const match = line.trim().match(/^(\d+)\s*[\.)\-:]\s*(.+)$/);
    if (match) map[Number(match[1])] = match[2].trim();
  });

  return { ok: true, reference: cleanReference, verses: cleanVerses.map((v) => ({ verse: Number(v.verse), text: map[Number(v.verse)] || String(v.text || "") })) };
}
