import dotenv from "dotenv";
import { readJson, sleep, parseArgs, normalizeBible, projectPath } from "./helpers.js";
import { readGeneratedChapter, saveGeneratedChapter } from "../services/generatedStore.js";
import { translateChapterText } from "../services/gemini.js";

dotenv.config();

const args = parseArgs();
const delay = Number(args.delay || process.env.GEMINI_DELAY_MS || 15000);
const onlyBook = args.book ? Number(args.book) : null;
const onlyChapter = args.chapter ? Number(args.chapter) : null;
const limit = args.limit ? Number(args.limit) : Infinity;
const force = Boolean(args.force);

function validateChapter(original, translated) {
  if (!translated || !Array.isArray(translated.verses)) throw new Error("Resposta sem lista de versículos.");
  if (translated.verses.length !== original.verses.length) throw new Error("Quantidade de versículos diferente da original.");
  const originalNumbers = original.verses.map((v) => Number(v.verse)).join(",");
  const translatedNumbers = translated.verses.map((v) => Number(v.verse)).join(",");
  if (originalNumbers !== translatedNumbers) throw new Error("Numeração dos versículos foi alterada.");
  for (const verse of translated.verses) {
    if (!String(verse.text || "").trim()) throw new Error(`Versículo ${verse.verse} veio vazio.`);
  }
}

async function main() {
  const raw = readJson(projectPath("data", "bible.json"));
  const books = normalizeBible(raw);
  let done = 0;
  let skipped = 0;

  for (const book of books) {
    if (onlyBook && book.id !== onlyBook) continue;
    for (const chapter of book.chapters) {
      if (onlyChapter && chapter.chapter !== onlyChapter) continue;
      if (done >= limit) break;

      const key = `${book.id}:${chapter.chapter}`;
      if (!force && readGeneratedChapter(key)) {
        skipped += 1;
        console.log(`PULOU ${book.name} ${chapter.chapter} (${key}) - já existe`);
        continue;
      }

      console.log(`Traduzindo ${book.name} ${chapter.chapter} (${key})...`);
      try {
        const result = await translateChapterText({ reference: `${book.name} ${chapter.chapter}`, verses: chapter.verses });
        validateChapter(chapter, result);
        saveGeneratedChapter(key, {
          ok: true,
          status: "ready",
          key,
          bookId: book.id,
          book: book.name,
          chapter: chapter.chapter,
          translatedAt: new Date().toISOString(),
          verses: result.verses,
        });
        done += 1;
        console.log(`OK ${book.name} ${chapter.chapter}`);
      } catch (error) {
        console.error(`ERRO ${book.name} ${chapter.chapter}: ${error.message}`);
      }

      if (done < limit) await sleep(delay);
    }
  }

  console.log(`Concluído. Gerados: ${done}. Pulados: ${skipped}.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
