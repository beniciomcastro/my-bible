import { getGeneratedChapter } from "./api.js";

const translatedChapters = new Map();
let enabled = false;
let onChangeCallback = null;
let statusCallback = null;

export function isChapterTranslationEnabled() {
  return enabled;
}

export function toggleChapterTranslation() {
  enabled = !enabled;
  if (onChangeCallback) onChangeCallback();
  return enabled;
}

export function setTranslationRenderCallback(callback) {
  onChangeCallback = callback;
}

export function setTranslationStatusCallback(callback) {
  statusCallback = callback;
}

function setStatus(message) {
  if (statusCallback) statusCallback(message || "");
}

export function makeChapterKey(bookId, chapter) {
  return `${bookId}:${chapter}`;
}

export function getSavedChapterTranslation(bookId, chapter) {
  return translatedChapters.get(makeChapterKey(bookId, chapter)) || null;
}

function saveTranslationResult(key, result) {
  const map = new Map((result.verses || []).map((v) => [Number(v.verse), v.text]));
  translatedChapters.set(key, map);
  if (onChangeCallback) onChangeCallback();
  return map;
}

export async function ensureChapterTranslation(chapterData) {
  if (!chapterData) return null;
  const key = makeChapterKey(chapterData.bookId, chapterData.chapter);
  if (translatedChapters.has(key)) return translatedChapters.get(key);

  try {
    const result = await getGeneratedChapter(chapterData.bookId, chapterData.chapter);
    setStatus(result.source === "libretranslate" ? "Tradução criada e salva localmente." : "Tradução carregada do arquivo local.");
    return saveTranslationResult(key, result);
  } catch (error) {
    setStatus("Não foi possível traduzir agora. Verifique se o LibreTranslate terminou de iniciar.");
    throw error;
  }
}

export function preloadAdjacentTranslations(chapters) {
  chapters.filter(Boolean).forEach((chapterData) => {
    ensureChapterTranslation(chapterData).catch(() => {});
  });
}
