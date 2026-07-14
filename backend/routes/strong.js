import express from "express";
import { findStrongByCode, searchStrong } from "../services/strongData.js";
import {
  getCachedStrong,
  getStrongStatus,
  markStrongPending,
  markStrongError,
  saveCachedStrong,
} from "../services/cache.js";
import { enqueueJob } from "../services/queue.js";
import { explainStrongWithLibre } from "../services/strongExplain.js";

const router = express.Router();

function publicOriginalPreview(item) {
  return {
    code: item.code,
    lang: item.lang,
    gloss: item.gloss || "Verbete Strong",
    original: item.original,
    translit: item.translit,
    preview: "Clique para gerar uma explicação simples em português.",
    score: item.score,
    status: "not_cached",
  };
}

function enqueueStrongTranslation(code) {
  const cleanCode = String(code || "").toUpperCase();
  const original = findStrongByCode(cleanCode);
  if (!original) return false;

  const existing = getStrongStatus(cleanCode);
  if (existing?.status === "pending") return true;

  markStrongPending(cleanCode);
  enqueueJob(`strong:${cleanCode}`, async () => {
    try {
      const translated = await explainStrongWithLibre(original);
      saveCachedStrong(cleanCode, translated);
    } catch (error) {
      markStrongError(cleanCode, error.message);
    }
  });
  return true;
}

router.get("/search", async (req, res) => {
  try {
    const q = req.query.q || "";
    const limit = Math.min(Number(req.query.limit || 8), 12);
    const results = searchStrong(q, limit);

    const output = results.map((item) => {
      const cached = getCachedStrong(item.code);
      if (cached) {
        return {
          code: cached.codigo,
          lang: cached.idioma,
          gloss: cached.glossario,
          original: cached.original,
          translit: cached.transliteracao,
          preview: cached.definicao_curta,
          score: item.score,
          status: "ready",
        };
      }
      return publicOriginalPreview(item);
    });

    res.json({ query: q, total: output.length, results: output });
  } catch (error) {
    res.status(error.status || 500).json({ error: "Erro ao pesquisar Strong", details: error.message });
  }
});

router.post("/:code/prepare", async (req, res) => {
  try {
    const code = String(req.params.code || "").toUpperCase();
    const original = findStrongByCode(code);
    if (!original) return res.status(404).json({ ok: false, error: "Strong não encontrado" });

    const cached = getCachedStrong(code);
    if (cached) return res.json({ ok: true, status: "ready", source: "cache", entry: cached });

    const status = getStrongStatus(code);
    if (status?.status === "error" && !req.body?.retry) {
      return res.status(409).json({ ok: false, status: "error", error: status.error || "Tradução falhou." });
    }

    enqueueStrongTranslation(code);
    res.status(202).json({ ok: true, status: "pending", message: "Tradução do Strong entrou na fila." });
  } catch (error) {
    res.status(error.status || 500).json({ ok: false, error: "Erro ao preparar Strong", details: error.message });
  }
});

router.get("/:code", async (req, res) => {
  try {
    const code = String(req.params.code || "").toUpperCase();
    const original = findStrongByCode(code);
    if (!original) return res.status(404).json({ error: "Strong não encontrado", details: "Código não existe na base local." });

    const cached = getCachedStrong(code);
    if (cached) return res.json({ status: "ready", source: "cache", entry: cached });

    const status = getStrongStatus(code);
    if (status?.status === "error") {
      return res.status(409).json({ status: "error", error: status.error || "Tradução falhou." });
    }

    enqueueStrongTranslation(code);
    return res.status(202).json({ status: "pending", message: "Tradução do Strong em preparo. Tente novamente em alguns segundos." });
  } catch (error) {
    res.status(error.status || 500).json({ error: "Erro ao carregar Strong", details: error.message });
  }
});

export default router;
