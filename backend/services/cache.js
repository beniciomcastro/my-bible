import fs from "fs";
import path from "path";

const CACHE_DIR = path.resolve("cache");
const STRONG_CACHE_FILE = path.join(CACHE_DIR, "strong-cache-v5.json");
const CHAPTER_CACHE_FILE = path.join(CACHE_DIR, "chapter-translation-cache-v2.json");
const STATUS_FILE = path.join(CACHE_DIR, "translation-status.json");
const STRONG_CACHE_VERSION = 6;
const CHAPTER_CACHE_VERSION = 2;

function ensureCacheFile(file) {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, "{}", "utf-8");
}

function readJson(file) {
  ensureCacheFile(file);
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {
    return {};
  }
}

function writeJson(file, value) {
  ensureCacheFile(file);
  fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf-8");
}

export function getCachedStrong(code) {
  const cache = readJson(STRONG_CACHE_FILE);
  const item = cache[String(code || "").toUpperCase()];
  if (!item || item.cacheVersion !== STRONG_CACHE_VERSION || item.status !== "ready") return null;
  return item;
}

export function getStrongStatus(code) {
  const cache = readJson(STRONG_CACHE_FILE);
  const item = cache[String(code || "").toUpperCase()];
  if (!item || item.cacheVersion !== STRONG_CACHE_VERSION) return null;
  return item;
}

export function markStrongPending(code) {
  const cache = readJson(STRONG_CACHE_FILE);
  const key = String(code || "").toUpperCase();
  cache[key] = {
    ...(cache[key] || {}),
    codigo: key,
    status: "pending",
    cacheVersion: STRONG_CACHE_VERSION,
    updatedAt: new Date().toISOString(),
  };
  writeJson(STRONG_CACHE_FILE, cache);
  return cache[key];
}

export function markStrongError(code, message) {
  const cache = readJson(STRONG_CACHE_FILE);
  const key = String(code || "").toUpperCase();
  cache[key] = {
    ...(cache[key] || {}),
    codigo: key,
    status: "error",
    error: message || "Erro ao traduzir Strong.",
    cacheVersion: STRONG_CACHE_VERSION,
    updatedAt: new Date().toISOString(),
  };
  writeJson(STRONG_CACHE_FILE, cache);
  return cache[key];
}

export function saveCachedStrong(code, value) {
  const cache = readJson(STRONG_CACHE_FILE);
  const key = String(code || "").toUpperCase();
  cache[key] = {
    ...value,
    codigo: value.codigo || key,
    status: "ready",
    cacheVersion: STRONG_CACHE_VERSION,
    cachedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeJson(STRONG_CACHE_FILE, cache);
  return cache[key];
}

export function getCachedChapterTranslation(key) {
  const cache = readJson(CHAPTER_CACHE_FILE);
  const item = cache[String(key || "")];
  if (!item || item.cacheVersion !== CHAPTER_CACHE_VERSION || item.status !== "ready") return null;
  return item;
}

export function getChapterTranslationStatus(key) {
  const cache = readJson(CHAPTER_CACHE_FILE);
  const item = cache[String(key || "")];
  if (!item || item.cacheVersion !== CHAPTER_CACHE_VERSION) return null;
  return item;
}

export function markChapterPending(key, value = {}) {
  const cache = readJson(CHAPTER_CACHE_FILE);
  const cleanKey = String(key || "");
  cache[cleanKey] = {
    ...(cache[cleanKey] || {}),
    ...value,
    key: cleanKey,
    status: "pending",
    cacheVersion: CHAPTER_CACHE_VERSION,
    updatedAt: new Date().toISOString(),
  };
  writeJson(CHAPTER_CACHE_FILE, cache);
  return cache[cleanKey];
}

export function markChapterError(key, message) {
  const cache = readJson(CHAPTER_CACHE_FILE);
  const cleanKey = String(key || "");
  cache[cleanKey] = {
    ...(cache[cleanKey] || {}),
    key: cleanKey,
    status: "error",
    error: message || "Erro ao traduzir capítulo.",
    cacheVersion: CHAPTER_CACHE_VERSION,
    updatedAt: new Date().toISOString(),
  };
  writeJson(CHAPTER_CACHE_FILE, cache);
  return cache[cleanKey];
}

export function saveCachedChapterTranslation(key, value) {
  const cache = readJson(CHAPTER_CACHE_FILE);
  const cleanKey = String(key || "");
  cache[cleanKey] = {
    ...value,
    key: cleanKey,
    status: "ready",
    cacheVersion: CHAPTER_CACHE_VERSION,
    cachedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeJson(CHAPTER_CACHE_FILE, cache);
  return cache[cleanKey];
}

export function getGlobalStatus() {
  return readJson(STATUS_FILE);
}

export function saveGlobalStatus(value) {
  writeJson(STATUS_FILE, { ...value, updatedAt: new Date().toISOString() });
}
