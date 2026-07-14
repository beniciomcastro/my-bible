import express from "express";
import { translateText, translateChapterText } from "../services/gemini.js";
import {
  getCachedChapterTranslation,
  getChapterTranslationStatus,
  markChapterPending,
  markChapterError,
  saveCachedChapterTranslation,
} from "../services/cache.js";
import { enqueueJob } from "../services/queue.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const result = await translateText(req.body || {});
    res.json(result);
  } catch (error) {
    res.status(error.status || 500).json({
      ok: false,
      error: error.message || "Erro ao traduzir com Gemini.",
    });
  }
});

function enqueueChapterTranslation({ key, reference, verses }) {
  const cacheKey = String(key || reference || "").trim();
  const existing = getChapterTranslationStatus(cacheKey);
  if (existing?.status === "pending") return;

  markChapterPending(cacheKey, { reference, versesCount: Array.isArray(verses) ? verses.length : 0 });
  enqueueJob(`chapter:${cacheKey}`, async () => {
    try {
      const result = await translateChapterText({ reference, verses });
      saveCachedChapterTranslation(cacheKey, result);
    } catch (error) {
      markChapterError(cacheKey, error.message);
    }
  });
}

router.post("/chapter", async (req, res) => {
  try {
    const { key, reference, verses, retry } = req.body || {};
    const cacheKey = String(key || reference || "").trim();

    if (!cacheKey) return res.status(400).json({ ok: false, error: "Chave da tradução não informada." });

    const cached = getCachedChapterTranslation(cacheKey);
    if (cached) return res.json({ ...cached, source: "cache" });

    const status = getChapterTranslationStatus(cacheKey);
    if (status?.status === "error" && !retry) {
      return res.status(409).json({ ok: false, status: "error", error: status.error || "Tradução falhou." });
    }

    enqueueChapterTranslation({ key: cacheKey, reference, verses });
    return res.status(202).json({ ok: true, status: "pending", message: "Tradução entrou na fila." });
  } catch (error) {
    res.status(error.status || 500).json({
      ok: false,
      error: error.message || "Erro ao traduzir capítulo com Gemini.",
    });
  }
});

router.get("/chapter/:key", async (req, res) => {
  try {
    const key = String(req.params.key || "");
    const cached = getCachedChapterTranslation(key);
    if (cached) return res.json({ ...cached, source: "cache" });

    const status = getChapterTranslationStatus(key);
    if (status?.status === "error") return res.status(409).json({ ok: false, status: "error", error: status.error || "Tradução falhou." });
    return res.status(202).json({ ok: true, status: "pending", message: "Tradução ainda em preparo." });
  } catch (error) {
    res.status(error.status || 500).json({ ok: false, error: error.message || "Erro ao consultar tradução." });
  }
});

export default router;
