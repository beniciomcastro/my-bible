import { cleanTextForTranslation, extractReferences, translateLibre } from "./libreTranslate.js";

const OLLAMA_URL = String(process.env.OLLAMA_URL || "").replace(/\/$/, "");
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";

const DIRECT_MEANINGS = new Map(Object.entries({
  H0776: "terra; solo; país; região",
  H1121: "filho; descendente; membro de um grupo",
  H0001: "pai; antepassado; origem",
  H0430: "Deus; deuses; autoridades",
  H0410: "Deus; poderoso",
  H7307: "espírito; sopro; vento",
  G4151: "espírito; sopro; vento",
  G2316: "Deus; divindade",
  G5207: "filho; descendente",
  G3962: "pai; antepassado",
  G0026: "amor",
  G0025: "amar",
  G3056: "palavra; mensagem; razão",
  G2889: "mundo; humanidade; ordem criada",
}));

const ENGLISH_MARKERS = /\b(the|and|or|of|to|from|with|without|whole|earth|land|part|man|woman|father|son|god|gods|spirit|breath|word|world|love|sin|king|lord|people|place|country|ground)\b/gi;
const PORTUGUESE_MARKERS = /\b(de|da|do|das|dos|e|ou|para|com|sem|terra|solo|país|região|homem|mulher|pai|filho|deus|espírito|palavra|mundo|amor|pecado|rei|senhor|povo|lugar)\b/gi;

function strip(value = "") {
  return cleanTextForTranslation(value)
    .replace(/\[[^\]]*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanMeaning(value = "") {
  return String(value || "")
    .replace(/^[-–—:;,.\s]+/, "")
    .replace(/[.]+$/, "")
    .replace(/\s*;\s*/g, "; ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function isPortuguese(value = "") {
  const text = String(value || "").toLowerCase();
  if (!text || text.length < 2) return false;
  const en = (text.match(ENGLISH_MARKERS) || []).length;
  const pt = (text.match(PORTUGUESE_MARKERS) || []).length;
  return en === 0 || pt >= en * 2;
}

function explanationFor(meaning = "", original = {}) {
  const text = `${meaning} ${original.gloss || ""}`.toLowerCase();
  if (/\bfilho|descendente\b/.test(text)) {
    return "Pode indicar um filho natural, um descendente ou alguém pertencente a uma família, povo ou grupo. Em alguns contextos, expressa uma relação espiritual, como em “filhos de Deus”.";
  }
  if (/\bpai|antepassado\b/.test(text)) {
    return "Pode indicar o pai natural, um antepassado, a origem de uma família ou uma autoridade. Quando se refere a Deus, descreve uma relação espiritual de cuidado e autoridade.";
  }
  if (/\bespírito|sopro|vento\b/.test(text)) {
    return "O contexto define se a palavra indica o Espírito de Deus, o espírito humano, um ser espiritual, o fôlego ou o vento.";
  }
  if (/\bdeus|deuses|divindade\b/.test(text)) {
    return "O contexto define se a palavra se refere ao Deus verdadeiro, a deuses, a seres espirituais ou a autoridades.";
  }
  if (/\bterra|solo|país|região\b/.test(text)) {
    return "Pode indicar o solo, uma terra ou região, um país ou a Terra de modo amplo. O sentido exato depende do versículo.";
  }
  if (/\bpalavra|mensagem|razão\b/.test(text)) {
    return "Pode indicar uma palavra falada, uma mensagem, um ensino ou uma ideia. Em certos textos, o contexto dá um sentido teológico mais específico.";
  }
  return "";
}

async function generateWithOllama(original) {
  if (!OLLAMA_URL) return null;

  const payload = {
    model: OLLAMA_MODEL,
    stream: false,
    format: "json",
    prompt: [
      "Crie uma ficha lexical bíblica curta em português do Brasil.",
      "Use somente os dados fornecidos e não invente informações.",
      "Responda exclusivamente em JSON com as chaves significado e explicacao.",
      "significado: de 1 a 4 sentidos curtos separados por ponto e vírgula.",
      "explicacao: somente quando houver mudança de sentido conforme o contexto; caso contrário, use string vazia.",
      `Código: ${original.code}`,
      `Idioma: ${original.lang || ""}`,
      `Original: ${original.original || ""}`,
      `Transliteração: ${original.translit || ""}`,
      `Resumo inglês: ${strip(original.gloss || "")}`,
      `Definição inglesa: ${strip(original.definition || "").slice(0, 1200)}`,
    ].join("\n"),
  };

  const response = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Ollama retornou HTTP ${response.status}`);
  const data = await response.json();
  const parsed = JSON.parse(data.response || "{}");
  const significado = cleanMeaning(parsed.significado);
  const explicacao = String(parsed.explicacao || "").trim();
  if (!isPortuguese(significado)) throw new Error("Ollama devolveu significado fora do padrão em português.");
  return { significado, explicacao };
}

async function translateMeaning(original) {
  const code = String(original.code || "").toUpperCase();
  if (DIRECT_MEANINGS.has(code)) return DIRECT_MEANINGS.get(code);

  const gloss = strip(original.gloss || "");
  const definition = strip(original.definition || "");
  const source = gloss || definition.split(/[.;]/)[0] || "";
  if (!source) return "significado não disponível";

  let translated = cleanMeaning(await translateLibre(source.slice(0, 500), { source: "en" }));
  if (!isPortuguese(translated)) {
    translated = cleanMeaning(await translateLibre(`Meaning: ${source.slice(0, 500)}`, { source: "en" }));
  }
  translated = translated.replace(/^significado\s*:\s*/i, "");
  if (!isPortuguese(translated)) {
    throw new Error("A tradução automática não produziu um significado confiável em português.");
  }
  return translated;
}

export async function generateStrongLexicon(original) {
  if (!original?.code) throw new Error("Strong inválido.");

  let generated = null;
  try {
    generated = await generateWithOllama(original);
  } catch (error) {
    console.warn(`[Strong ${original.code}] Ollama indisponível: ${error.message}`);
  }

  const significado = cleanMeaning(generated?.significado || await translateMeaning(original));
  const explicacao = String(generated?.explicacao || explanationFor(significado, original)).trim();

  return {
    schemaVersion: "strong-lexicon-v5",
    codigo: String(original.code).toUpperCase(),
    idioma: original.lang || (String(original.code).startsWith("H") ? "Hebraico" : "Grego"),
    original: original.original || "",
    transliteracao: original.translit || "",
    significado,
    glossario: significado,
    definicao_curta: significado,
    explicacao,
    referencias: extractReferences(original.definition || original.preview || "", 18),
    provider: generated ? `ollama:${OLLAMA_MODEL}` : "libretranslate-with-validation",
    generatedAt: new Date().toISOString(),
  };
}
