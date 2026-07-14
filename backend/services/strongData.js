import fs from "fs";
import path from "path";

const STRONG_FILE = path.join(process.cwd(), "data", "strong.json");
const CACHE_FILE = path.join(process.cwd(), "cache", "strong-cache.json");

let strongData = null;
let strongIndex = null;

const PT_ALIASES = {
  deus: ["god", "deity", "divine", "G2316", "H0430", "H0410", "H0426", "H0433"],
  senhor: ["lord", "master", "sir", "G2962", "H3068", "H0113"],
  jesus: ["jesus", "G2424"],
  cristo: ["christ", "messiah", "anointed", "G5547", "H4899"],
  espirito: ["spirit", "wind", "breath", "G4151", "H7307"],
  espírito: ["spirit", "wind", "breath", "G4151", "H7307"],
  santo: ["holy", "saint", "sacred", "G40", "H6918"],
  amor: ["love", "beloved", "charity", "G25", "G26", "H0157", "H0160"],
  graca: ["grace", "favor", "kindness", "G5485", "H2580"],
  graça: ["grace", "favor", "kindness", "G5485", "H2580"],
  fe: ["faith", "belief", "trust", "G4102", "H0530"],
  fé: ["faith", "belief", "trust", "G4102", "H0530"],
  pecado: ["sin", "offense", "transgression", "G266", "H2403"],
  justica: ["righteousness", "justice", "right", "G1343", "H6666"],
  justiça: ["righteousness", "justice", "right", "G1343", "H6666"],
  justo: ["righteous", "just", "lawful", "G1342", "H6662"],
  vida: ["life", "living", "G2222", "H2416"],
  morte: ["death", "dead", "G2288", "H4194"],
  mundo: ["world", "cosmos", "age", "G2889", "G165"],
  palavra: ["word", "speech", "logos", "G3056", "H1697"],
  verbo: ["word", "logos", "G3056"],
  carne: ["flesh", "body", "G4561", "H1320"],
  homem: ["man", "human", "person", "G444", "H0120", "H0376"],
  mulher: ["woman", "wife", "G1135", "H0802"],
  pai: ["father", "parent", "G3962", "H0001"],
  filho: ["son", "child", "G5207", "H1121"],
  rei: ["king", "ruler", "G935", "H4428"],
  reino: ["kingdom", "reign", "G932", "H4467"],
  ceu: ["heaven", "sky", "G3772", "H8064"],
  céu: ["heaven", "sky", "G3772", "H8064"],
  terra: ["earth", "land", "ground", "G1093", "H0776"],
  pao: ["bread", "loaf", "G740", "H3899"],
  pão: ["bread", "loaf", "G740", "H3899"],
  sangue: ["blood", "G129", "H1818"],
  paz: ["peace", "shalom", "G1515", "H7965"],
  verdade: ["truth", "true", "G225", "H0571"],
  caminho: ["way", "road", "path", "G3598", "H1870"],
  luz: ["light", "G5457", "H0216"],
  trevas: ["darkness", "G4655", "H2822"],
  igreja: ["church", "assembly", "G1577"],
  oracao: ["prayer", "pray", "G4335", "H8605"],
  oração: ["prayer", "pray", "G4335", "H8605"],
  alianca: ["covenant", "testament", "G1242", "H1285"],
  aliança: ["covenant", "testament", "G1242", "H1285"],
  profeta: ["prophet", "G4396", "H5030"],
  anjo: ["angel", "messenger", "G32", "H4397"],
  servo: ["servant", "slave", "G1401", "H5650"],
  sacerdote: ["priest", "G2409", "H3548"],
  altar: ["altar", "G2379", "H4196"],
  templo: ["temple", "sanctuary", "G2411", "H1964"],
  evangelho: ["gospel", "good news", "G2098"],
  salvacao: ["salvation", "save", "deliverance", "G4991", "H3444"],
  salvação: ["salvation", "save", "deliverance", "G4991", "H3444"],
  salvador: ["savior", "deliverer", "G4990", "H3467"],
  sabedoria: ["wisdom", "wise", "G4678", "H2451"],
  lei: ["law", "torah", "G3551", "H8451"],
  mandamento: ["commandment", "command", "G1785", "H4687"],
  temor: ["fear", "reverence", "G5401", "H3374"],
  alma: ["soul", "life", "G5590", "H5315"],
  coracao: ["heart", "mind", "G2588", "H3820"],
  coração: ["heart", "mind", "G2588", "H3820"],
  misericordia: ["mercy", "compassion", "kindness", "G1656", "H2617"],
  misericórdia: ["mercy", "compassion", "kindness", "G1656", "H2617"],
  gloria: ["glory", "honor", "G1391", "H3519"],
  glória: ["glory", "honor", "G1391", "H3519"],
  poder: ["power", "might", "strength", "G1411", "H3581"],
  nome: ["name", "G3686", "H8034"]
};

function normalizeCode(code = "") {
  const raw = String(code || "").trim().toUpperCase();
  const match = raw.match(/^([GH])(\d{1,4})$/);
  if (!match) return raw;
  return `${match[1]}${match[2].padStart(4, "0")}`;
}

function normalize(text = "") {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9\u0370-\u03ff\u0590-\u05ff\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanPreview(text = "", max = 220) {
  const clean = String(text)
    .replace(/<ref[^>]*>.*?<\/ref>/gis, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

  return clean.length > max ? `${clean.slice(0, max).trim()}...` : clean;
}

function readCache() {
  try {
    if (!fs.existsSync(CACHE_FILE)) return {};
    return JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
  } catch {
    return {};
  }
}

function loadStrong() {
  if (strongData) return strongData;

  if (!fs.existsSync(STRONG_FILE)) {
    throw new Error(`Arquivo Strong não encontrado em: ${STRONG_FILE}`);
  }

  strongData = JSON.parse(fs.readFileSync(STRONG_FILE, "utf-8"));
  return strongData;
}

function buildIndex() {
  if (strongIndex) return strongIndex;
  const cache = readCache();

  strongIndex = loadStrong().map((item) => {
    const code = normalizeCode(item.code || item.codigo || item.id || "");
    const cached = cache[code] || {};
    const gloss = cached.glossario || item.gloss || item.glossario || "";
    const definition = cached.definicao_curta || cached.definicao || item.definition || item.definicao || "";
    const original = item.original || cached.original || "";
    const translit = item.translit || cached.transliteracao || item.transliteracao || "";
    const lang = item.lang || cached.idioma || (code.startsWith("H") ? "Hebraico" : "Grego");

    return {
      ...item,
      code,
      lang,
      gloss,
      original,
      translit,
      preview: cleanPreview(definition || gloss),
      searchable: normalize(`${code} ${gloss} ${definition} ${original} ${translit}`)
    };
  });

  return strongIndex;
}

function expandedQueries(query) {
  const q = normalize(query);
  const parts = q.split(" ").filter(Boolean);
  const alias = PT_ALIASES[q] || [];
  const codeLike = String(query || "").trim().toUpperCase();
  const codeNormalized = /^\d+$/.test(codeLike) ? [codeLike.padStart(4, "0")] : [];

  return Array.from(new Set([q, ...parts, ...alias.map(normalize), ...alias.map((a) => String(a).toUpperCase()), ...codeNormalized].filter(Boolean)));
}

function scoreItem(item, rawQuery, terms) {
  const code = item.code.toUpperCase();
  const qCode = String(rawQuery || "").trim().toUpperCase();
  let score = 0;

  if (code === qCode) score += 1000;
  if (code.includes(qCode) && qCode.length >= 2) score += 160;

  for (const term of terms) {
    if (!term) continue;
    const normalizedTerm = normalize(term);
    const upperTerm = String(term).toUpperCase();

    if (code === upperTerm) score += 500;
    if (code.includes(upperTerm) && upperTerm.length >= 2) score += 100;
    if (normalize(item.gloss) === normalizedTerm) score += 120;
    if (normalize(item.gloss).includes(normalizedTerm)) score += 70;
    if (normalize(item.translit).includes(normalizedTerm)) score += 55;
    if (normalize(item.original).includes(normalizedTerm)) score += 55;
    if (item.searchable.includes(normalizedTerm)) score += 18;
  }

  if (code.startsWith("G")) score += 0.5;
  return score;
}

export function findStrongByCode(code) {
  const normalizedCode = normalizeCode(code);
  return loadStrong().find((item) => normalizeCode(item.code || item.codigo || item.id || "") === normalizedCode) || null;
}

export function searchStrong(query, limit = 50) {
  const q = String(query || "").trim();
  if (!q) return [];

  const terms = expandedQueries(q);

  return buildIndex()
    .map((item) => ({ ...item, score: scoreItem(item, q, terms) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.code.localeCompare(b.code))
    .slice(0, Number(limit) || 50)
    .map((item) => ({
      code: item.code,
      lang: item.lang,
      gloss: item.gloss,
      original: item.original,
      translit: item.translit,
      morph: item.morph || "",
      preview: item.preview,
      score: item.score
    }));
}
