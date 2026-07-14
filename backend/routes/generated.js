import express from "express";
import { readGeneratedChapter, readGeneratedStrong, saveGeneratedChapter, saveGeneratedStrong, generatedStats } from "../services/generatedStore.js";
import { findStrongByCode, searchStrong } from "../services/strongData.js";
import { translateVersesWithLibre } from "../services/libreTranslate.js";
import { generateStrongLexicon } from "../services/lexiconGenerator.js";
import fs from "fs";
import path from "path";

const router = express.Router();
const biblePath = path.join(process.cwd(), "data", "bible.json");
let bibleRows = null;

function getBibleRows() {
  if (!bibleRows) bibleRows = JSON.parse(fs.readFileSync(biblePath, "utf8"));
  return bibleRows;
}

function getChapterRows(bookId, chapter) {
  return getBibleRows()
    .filter((v) => Number(v.bookId) === Number(bookId) && Number(v.chapter) === Number(chapter))
    .sort((a, b) => Number(a.verse) - Number(b.verse));
}

function originalStrongMessage(original) {
  return {
    codigo: original.code,
    idioma: original.lang,
    original: original.original,
    transliteracao: original.translit,
    glossario: "Preparando tradução",
    definicao_curta: "A tradução deste verbete será criada com LibreTranslate e salva no cache local.",
    sentidos: [],
    uso_biblico: "Clique novamente em alguns segundos se a tradução ainda estiver sendo preparada.",
  };
}

router.get("/stats", (req, res) => {
  res.json({ ok: true, ...generatedStats(), provider: "libretranslate" });
});

router.get("/chapter/:bookId/:chapter", async (req, res) => {
  try {
    const key = `${req.params.bookId}:${req.params.chapter}`;
    const cached = readGeneratedChapter(key);
    if (cached) return res.json({ ok: true, status: "ready", source: "generated", ...cached });

    const rows = getChapterRows(req.params.bookId, req.params.chapter);
    if (!rows.length) {
      return res.status(404).json({ ok: false, status: "missing", key, error: "Capítulo não encontrado na base local." });
    }

    const result = await translateVersesWithLibre({
      bookId: req.params.bookId,
      book: rows[0].book,
      chapter: req.params.chapter,
      verses: rows.map((v) => ({ verse: v.verse, text: v.text })),
    });

    saveGeneratedChapter(key, result);
    res.json({ ...result, source: "libretranslate" });
  } catch (error) {
    res.status(503).json({
      ok: false,
      status: "error",
      error: "Não foi possível traduzir agora pelo LibreTranslate.",
      details: error.message,
    });
  }
});

router.get("/strong/search", async (req, res) => {
  try {
    const q = String(req.query.q || "");
    const limit = Math.min(Number(req.query.limit || 8), 12);
    const results = searchStrong(q, limit).map((item) => {
      const translated = readGeneratedStrong(item.code);
      if (translated && translated.schemaVersion === "strong-lexicon-v5") {
        return {
          code: translated.codigo,
          lang: translated.idioma,
          gloss: translated.glossario,
          original: translated.original,
          translit: translated.transliteracao,
          preview: translated.definicao_curta,
          score: item.score,
          status: "ready",
        };
      }
      return {
        code: item.code,
        lang: item.lang,
        gloss: "Clique para preparar",
        original: item.original,
        translit: item.translit,
        preview: "Ainda não está no léxico local. Ao abrir, será preparado em português e salvo.",
        score: item.score,
        status: "missing",
      };
    });
    res.json({ query: q, total: results.length, results });
  } catch (error) {
    res.status(500).json({ error: "Erro ao pesquisar Strong", details: error.message });
  }
});

router.get("/strong/:code", async (req, res) => {
  try {
    const code = String(req.params.code || "").toUpperCase();
    const original = findStrongByCode(code);
    if (!original) return res.status(404).json({ ok: false, error: "Strong não encontrado" });

    const cached = readGeneratedStrong(code);
    if (cached && cached.schemaVersion === "strong-lexicon-v5") return res.json({ ok: true, status: "ready", source: "generated", entry: cached });

    const translated = await generateStrongLexicon(original);
    saveGeneratedStrong(code, translated);
    return res.json({ ok: true, status: "ready", source: translated.provider || "lexicon-generator", entry: translated });
  } catch (error) {
    const code = String(req.params.code || "").toUpperCase();
    const original = findStrongByCode(code);
    return res.status(503).json({
      ok: false,
      status: "error",
      error: "Não foi possível preparar este verbete em português agora.",
      details: error.message,
      entry: original ? originalStrongMessage(original) : null,
    });
  }
});

export default router;
