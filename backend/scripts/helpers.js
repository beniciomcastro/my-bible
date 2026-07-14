import fs from "fs";
import path from "path";

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

export function normalizeBible(raw) {
  const booksMap = new Map();
  raw.forEach((v) => {
    const bookId = Number(v.bookId);
    if (!booksMap.has(bookId)) {
      booksMap.set(bookId, { id: bookId, name: v.book, chapters: new Map() });
    }
    const book = booksMap.get(bookId);
    const chapterNumber = Number(v.chapter);
    if (!book.chapters.has(chapterNumber)) book.chapters.set(chapterNumber, []);
    book.chapters.get(chapterNumber).push({ verse: Number(v.verse), text: String(v.text || "") });
  });

  return Array.from(booksMap.values())
    .sort((a, b) => a.id - b.id)
    .map((book) => ({
      ...book,
      chapters: Array.from(book.chapters.entries())
        .sort(([a], [b]) => a - b)
        .map(([chapter, verses]) => ({ chapter, verses: verses.sort((a, b) => a.verse - b.verse) })),
    }));
}

export function projectPath(...parts) {
  return path.join(process.cwd(), ...parts);
}
