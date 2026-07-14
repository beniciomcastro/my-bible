import fs from "fs";
import path from "path";

const ROOT = process.env.GENERATED_DIR || path.join(process.cwd(), "generated");
const CHAPTER_DIR = path.join(ROOT, "chapters_pt");
const STRONG_DIR = path.join(ROOT, "strong_pt");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function safeKey(value = "") {
  return String(value || "").toLowerCase().replace(/[^a-z0-9:_-]/g, "");
}

export function chapterFilePath(key) {
  const clean = safeKey(key).replace(/:/g, "/");
  return path.join(CHAPTER_DIR, `${clean}.json`);
}

export function strongFilePath(code) {
  const clean = String(code || "").toUpperCase().replace(/[^GH0-9]/g, "");
  return path.join(STRONG_DIR, `${clean}.json`);
}

export function readGeneratedChapter(key) {
  const file = chapterFilePath(key);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function saveGeneratedChapter(key, data) {
  const file = chapterFilePath(key);
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

export function readGeneratedStrong(code) {
  const file = strongFilePath(code);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function saveGeneratedStrong(code, data) {
  const file = strongFilePath(code);
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

export function generatedStats() {
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return 0;
    let count = 0;
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      count += item.isDirectory() ? walk(full) : item.name.endsWith(".json") ? 1 : 0;
    }
    return count;
  };
  return { chapters: walk(CHAPTER_DIR), strong: walk(STRONG_DIR), root: ROOT };
}
