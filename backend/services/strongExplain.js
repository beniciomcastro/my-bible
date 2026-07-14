import { cleanTextForTranslation, translateLibre } from "./libreTranslate.js";

const TERM_PT = new Map(Object.entries({
  "god":"Deus","gods":"deuses","deity":"divindade","divine":"divino","lord":"Senhor","master":"senhor","jesus":"Jesus","christ":"Cristo","messiah":"Messias",
  "spirit":"espírito","breath":"sopro","wind":"vento","holy spirit":"Espírito Santo","holy":"santo","love":"amor","to love":"amar","beloved":"amado",
  "grace":"graça","faith":"fé","sin":"pecado","to sin":"pecar","righteousness":"justiça","life":"vida","death":"morte","world":"mundo","word":"palavra",
  "flesh":"carne","man":"homem","woman":"mulher","father":"pai","son":"filho","child":"filho/criança","children":"filhos","king":"rei","kingdom":"reino",
  "heaven":"céu","earth":"terra","bread":"pão","blood":"sangue","peace":"paz","truth":"verdade","way":"caminho","light":"luz","darkness":"trevas",
  "church":"igreja","prayer":"oração","covenant":"aliança","prophet":"profeta","angel":"anjo","servant":"servo","priest":"sacerdote","temple":"templo",
  "salvation":"salvação","wisdom":"sabedoria","law":"lei","commandment":"mandamento","fear":"temor","soul":"alma","heart":"coração","mercy":"misericórdia",
  "glory":"glória","power":"poder","name":"nome","truth":"verdade","judge":"juiz","judges":"juízes","seed":"descendência","house":"casa/família"
}));

const PHRASE_PT = new Map(Object.entries({
  "human love for human object":"amor humano por outra pessoa",
  "of man toward man":"amor entre pessoas",
  "of man toward himself":"amor por si mesmo",
  "between man and woman":"amor entre homem e mulher",
  "sexual desire":"desejo sexual",
  "god's love to his people":"amor de Deus pelo seu povo",
  "to individual men":"amor dirigido a pessoas específicas",
  "to people israel":"amor dirigido ao povo de Israel",
  "of air in motion":"vento ou ar em movimento",
  "frame of mind":"disposição interior",
  "an incorporeal being":"ser espiritual",
  "of the holy spirit":"o Espírito Santo"
}));

function normalize(value = "") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripMarkup(value = "") {
  return cleanTextForTranslation(value)
    .replace(/<ref=[^>]+>/gi, " ")
    .replace(/<\/ref>/gi, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*(?:M|MM|AS|DB|ICC|VGT|Cremer|Swete|Bl\.|WM|LXX|cf\.|§)[^)]*\)/gi, " ")
    .replace(/\b(?:Mat|Mrk|Mark|Luk|Luke|Jhn|John|Act|Rom|Co|Cor|Gal|Eph|Php|Phil|Col|Th|Ti|Tim|Heb|Pe|Pet|Rev|Psa|Ps)\.?\s*\d+[.:]\d+(?:[,:;\s\d.-]*)?/gi, " ")
    .replace(/[·•_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanGloss(value = "") {
  const raw = stripMarkup(value).trim();
  if (!raw) return "";

  const candidates = raw
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 4);

  const translated = candidates.map((part) => {
    const key = normalize(part);
    if (PHRASE_PT.has(key)) return PHRASE_PT.get(key);
    if (TERM_PT.has(key)) return TERM_PT.get(key);
    if (part.includes("/")) {
      return part.split("/").map((p) => TERM_PT.get(normalize(p)) || p.trim()).filter(Boolean).join("/");
    }
    return part;
  });

  const unique = [];
  for (const item of translated) {
    const n = normalize(item);
    if (n && !unique.some((x) => normalize(x) === n)) unique.push(item);
  }

  return unique.slice(0, 3).join("; ");
}

async function translateShort(text, fallback = "") {
  const clean = stripMarkup(text);
  if (!clean) return fallback;
  const key = normalize(clean);
  if (PHRASE_PT.has(key)) return PHRASE_PT.get(key);
  if (TERM_PT.has(key)) return TERM_PT.get(key);
  const fromGloss = cleanGloss(clean);
  if (fromGloss && normalize(fromGloss) !== normalize(clean)) return fromGloss;
  try {
    const translated = await translateLibre(clean, { source: "en" });
    return simplifyPortuguese(translated || clean) || fallback || clean;
  } catch {
    return fallback || clean;
  }
}

function simplifyPortuguese(value = "") {
  return String(value || "")
    .replace(/\bdo homem para com o homem\b/gi, "entre pessoas")
    .replace(/\bdo homem para consigo mesmo\b/gi, "amor por si mesmo")
    .replace(/\bobjeto humano\b/gi, "outra pessoa")
    .replace(/\s+/g, " ")
    .trim();
}

function titleFromGloss(glossPt = "") {
  return String(glossPt || "")
    .split(/[;,]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("; ") || "verbete";
}

function detectTheme(text = "") {
  const n = normalize(text);
  if (/\b(filho|filhos|filho crianca|descendente|son|child|children|seed)\b/.test(n)) return "filho";
  if (/\b(pai|father|parent)\b/.test(n)) return "pai";
  if (/\b(deus|deuses|divin|god|gods|deity|elohim|theos)\b/.test(n)) return "deus";
  if (/\b(espirito|sopro|respiracao|vento|spirit|breath|wind|pneuma|ruach)\b/.test(n)) return "espirito";
  if (/\b(amor|amar|amado|love|beloved|charity)\b/.test(n)) return "amor";
  if (/\b(pecado|pecar|culpa|sin|miss|guilt|transgression)\b/.test(n)) return "pecado";
  if (/\b(palavra|verbo|word|logos|speech)\b/.test(n)) return "palavra";
  if (/\b(mundo|world|cosmos|age)\b/.test(n)) return "mundo";
  return "";
}

function buildExplanation(theme, significado) {
  switch (theme) {
    case "filho":
      return "Pode falar de filho natural, descendente, herdeiro ou alguém que pertence a uma família, povo ou grupo. Em alguns textos, a ideia é espiritual: relação com Deus, como em “filhos de Deus”.";
    case "pai":
      return "Pode indicar o pai natural, um antepassado, uma autoridade ou alguém visto como origem de uma família, povo ou tradição. Quando usado para Deus, aponta para cuidado, autoridade e relação espiritual.";
    case "deus":
      return "Pode se referir ao Deus verdadeiro, a deuses falsos, a seres espirituais ou a autoridades, dependendo do contexto. O próprio versículo mostra qual sentido está em uso.";
    case "espirito":
      return "Pode significar vento, sopro, espírito humano, disposição interior, ser espiritual ou o Espírito Santo. O contexto é essencial para diferenciar esses sentidos.";
    case "amor":
      return "Pode indicar amor, afeição, amizade, cuidado ou desejo. Em textos bíblicos, pode falar tanto de relações humanas quanto do amor de Deus pelo seu povo.";
    case "pecado":
      return "Costuma indicar erro, culpa, transgressão ou afastamento da vontade de Deus. Em alguns contextos também pode aparecer ligado à purificação ou oferta pelo pecado.";
    case "palavra":
      return "Pode indicar palavra falada, mensagem, discurso, ordem ou razão. No Novo Testamento, em alguns contextos também tem peso teológico especial, como em João 1.";
    case "mundo":
      return "Pode indicar o mundo criado, a humanidade, uma época ou o sistema humano afastado de Deus. O sentido muda conforme o contexto.";
    default:
      return "";
  }
}

function extractCodes(original, definition) {
  return Array.from(new Set(`${original.definition || ""} ${definition || ""}`.match(/\b[GH]\d{3,4}\b/gi) || []))
    .map((code) => code.toUpperCase())
    .filter((code) => code !== String(original.code).toUpperCase())
    .slice(0, 8);
}

function buildPronunciation(original) {
  const translit = String(original.translit || original.transliteracao || "").trim();
  return translit ? translit.replace(/[._]/g, "-") : "";
}

export async function explainStrongWithLibre(original) {
  if (!original?.code) throw new Error("Strong inválido.");

  const code = String(original.code || "").toUpperCase();
  const lang = original.lang || (code.startsWith("H") ? "Hebraico" : "Grego");
  const glossRaw = stripMarkup(original.gloss || original.glossario || "");
  const definitionRaw = stripMarkup(original.definition || original.definicao || original.preview || "");

  const glossPtRaw = await translateShort(glossRaw, cleanGloss(glossRaw));
  const significado = titleFromGloss(glossPtRaw || cleanGloss(definitionRaw) || glossRaw || "Significado não disponível");

  const theme = detectTheme(`${significado} ${glossRaw} ${definitionRaw} ${original.translit || ""}`);
  const explicacao = buildExplanation(theme, significado);
  const relatedCodes = extractCodes(original, definitionRaw);

  return {
    codigo: code,
    idioma: lang,
    original: original.original || "",
    transliteracao: original.translit || original.transliteracao || "",
    pronuncia: buildPronunciation(original),
    glossario: significado,
    significado,
    definicao_curta: significado,
    explicacao,
    codigos_relacionados: relatedCodes,
    referencias: [],
    fonte_original: {
      gloss: glossRaw,
      definition: definitionRaw,
      morph: original.morph || ""
    },
    provider: "strong-lexical-card-local-v3",
    quality: "simple_local_lexicon",
    generatedAt: new Date().toISOString(),
  };
}
