import { getStrong, searchStrong } from "./api.js";
import { openPopup, closePopup, setStrongSearch, setSelectedStrong, getState } from "./state.js";
import { getFlatVerses, goToWithReturn } from "./bible.js";

const DEBOUNCE_MS = 240;
const MAX_RELATED_TEXTS = 18;
let debounceTimer = null;
let activePopupAnchor = null;
let popupRaf = null;

const popup = () => document.getElementById("strongPopup");

export function initStrong() {
  document.addEventListener("click", handleStrongClick);
  document.addEventListener("click", handleOutsidePopup);
  window.addEventListener("scroll", schedulePopupReposition, { passive: true, capture: true });
  window.addEventListener("resize", schedulePopupReposition);
  document.addEventListener("bible-popup-open", (event) => {
    if (event.detail?.owner !== "strong") activePopupAnchor = null;
  });

  const input = document.getElementById("strongSearchInput");
  const button = document.getElementById("strongSearchBtn");

  input.value = getState().strongSearch || "";

  button.addEventListener("click", runStrongSearch);

  input.addEventListener("input", () => {
    setStrongSearch(input.value);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runStrongSearch, DEBOUNCE_MS);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") runStrongSearch();
  });

  if ((input.value || "").trim()) {
    runStrongSearch();
  } else {
    renderStrongWelcome();
  }
}

async function handleStrongClick(event) {
  const el = event.target.closest("[data-strong]");
  if (!el) return;

  event.stopPropagation();

  const code = el.dataset.strong;
  activePopupAnchor = el;
  popup().dataset.owner = "strong";
  document.dispatchEvent(new CustomEvent("bible-popup-open", { detail: { owner: "strong" } }));
  const rect = el.getBoundingClientRect();

  openPopup(code, rect.left, rect.bottom);
  showPopupLoading(rect);

  try {
    const data = await loadApprovedStrong(code);
    showPopup(data.entry, rect);
  } catch (error) {
    showPopupError(error.message, rect);
  }
}


async function loadApprovedStrong(code, onStatus = null) {
  if (onStatus) onStatus(`Carregando ${code} dos arquivos locais...`);
  const data = await getStrong(code);
  if (data.entry) return data;
  throw new Error(data.error || "Tradução Strong ainda não gerada.");
}

function handleOutsidePopup(event) {
  if (!event.target.closest("#strongPopup") && !event.target.closest("[data-strong]") && !event.target.closest("[data-strong-result]") && !event.target.closest("[data-related-go]")) {
    closePopup();
    activePopupAnchor = null;
    popup().classList.add("hidden");
  }
}

function schedulePopupReposition() {
  if (popupRaf) return;
  popupRaf = requestAnimationFrame(() => {
    popupRaf = null;
    repositionOpenPopup();
  });
}

function repositionOpenPopup() {
  const box = popup();
  if (box.classList.contains("hidden") || !activePopupAnchor || box.dataset.owner !== "strong") return;

  const rect = activePopupAnchor.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > window.innerHeight) {
    box.classList.add("hidden");
    activePopupAnchor = null;
    return;
  }

  positionPopup(rect);
}

function positionPopup(rect) {
  const box = popup();
  const margin = 14;
  const gap = 10;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(440, viewportWidth - margin * 2);

  box.style.width = `${Math.max(280, width)}px`;
  box.style.maxHeight = "none";

  const naturalHeight = Math.min(box.scrollHeight || 420, viewportHeight - margin * 2);
  const below = viewportHeight - rect.bottom - gap - margin;
  const above = rect.top - gap - margin;
  const placeBelow = below >= Math.min(naturalHeight, 260) || below >= above;
  const available = Math.max(180, placeBelow ? below : above);
  const height = Math.min(naturalHeight, available);

  let left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(margin, Math.min(left, viewportWidth - width - margin));

  let top = placeBelow ? rect.bottom + gap : rect.top - height - gap;
  top = Math.max(margin, Math.min(top, viewportHeight - height - margin));

  box.style.left = `${Math.round(left)}px`;
  box.style.top = `${Math.round(top)}px`;
  box.style.maxHeight = `${Math.floor(height)}px`;
}

function showPopupLoading(rect) {
  const box = popup();
  box.innerHTML = `<div class="loading">Carregando Strong traduzido...</div>`;
  box.classList.remove("hidden");
  positionPopup(rect);
}

function showPopupError(message, rect) {
  const box = popup();
  box.innerHTML = `<div class="error">${escapeHtml(message)}</div>`;
  box.classList.remove("hidden");
  positionPopup(rect);
}

function showPopup(entry, rect) {
  const box = popup();
  box.innerHTML = renderStrongEntry(entry, { compact: true });
  box.classList.remove("hidden");
  attachStrongReferenceClicks(box);
  positionPopup(rect);
}

function renderStrongWelcome() {
  document.getElementById("strongResults").innerHTML = `
    <div class="empty">
      Pesquise por um termo, código Strong, transliteração, grego ou hebraico.
    </div>
  `;

  document.getElementById("strongDetails").innerHTML = `
    <h3>Dicionário Strong</h3>
    <p class="meta">Busca em português, código, original e transliteração.</p>
    <p>Digite algo como <strong>Deus</strong>, <strong>amor</strong>, <strong>G2316</strong>, <strong>theos</strong> ou <strong>λόγος</strong>.</p>
  `;
}

async function runStrongSearch() {
  const input = document.getElementById("strongSearchInput");
  const resultsBox = document.getElementById("strongResults");

  const query = input.value.trim();
  setStrongSearch(query);

  if (!query) {
    renderStrongWelcome();
    return;
  }

  if (query.length < 2 && !/^[GH]\d/i.test(query)) {
    resultsBox.innerHTML = `<div class="empty">Digite pelo menos 2 caracteres.</div>`;
    return;
  }

  resultsBox.innerHTML = `<div class="loading">Pesquisando...</div>`;

  try {
    const data = await searchStrong(query);
    renderStrongResults(data.results || [], query);
  } catch (error) {
    resultsBox.innerHTML = `<div class="error">${escapeHtml(error.message)}</div>`;
  }
}

function renderStrongResults(results, query) {
  const resultsBox = document.getElementById("strongResults");

  if (!results.length) {
    resultsBox.innerHTML = `<div class="empty">Nenhum Strong encontrado para “${escapeHtml(query)}”.</div>`;
    return;
  }

  resultsBox.innerHTML = `
    <div class="strong-count">${results.length} resultado${results.length > 1 ? "s" : ""}</div>
    ${results.map((item) => renderStrongResultItem(item, query)).join("")}
  `;

  resultsBox.querySelectorAll("[data-strong-result]").forEach((item) => {
    item.addEventListener("click", () => loadStrongDetails(item.dataset.strongResult));
  });

  const first = results[0];
  if (first?.code) loadStrongDetails(first.code);
}

function renderStrongResultItem(item, query) {
  const code = item.code || item.codigo || item.id || "";
  const gloss = item.gloss || item.glossario || "";
  const original = item.original || "";
  const translit = item.translit || item.transliteracao || "";
  const lang = item.lang || item.idioma || (String(code).startsWith("H") ? "Hebraico" : "Grego");
  const preview = item.preview || "";

  return `
    <button class="strong-item" type="button" data-strong-result="${escapeHtml(code)}">
      <strong>${escapeHtml(code)} · ${highlightSmall(gloss, query)}</strong>
      <p>${escapeHtml(lang)} · ${escapeHtml(original)} ${translit ? `· ${escapeHtml(translit)}` : ""}</p>
      ${preview ? `<span>${highlightSmall(preview, query)}</span>` : ""}
    </button>
  `;
}

async function loadStrongDetails(code) {
  const details = document.getElementById("strongDetails");
  setSelectedStrong(code);

  details.innerHTML = `<div class="loading">Carregando ${escapeHtml(code)}...</div>`;

  try {
    const data = await loadApprovedStrong(code, (message) => {
      details.innerHTML = `<div class="loading">${escapeHtml(message)}</div>`;
    });
    const entry = data.entry;
    details.innerHTML = renderStrongEntry(entry, { compact: false });
    attachRelatedTextClicks(details);
    attachStrongCodeClicks(details);
    attachStrongReferenceClicks(details);
  } catch (error) {
    details.innerHTML = `<div class="error">${escapeHtml(error.message)}</div>`;
  }
}

function renderStrongEntry(entry, { compact = false } = {}) {
  const titulo = `${entry.codigo || ""} · ${entry.significado || entry.glossario || "Strong"}`;
  const originalLine = `${entry.original || ""}${entry.transliteracao ? ` · ${entry.transliteracao}` : ""}`;
  const significado = cleanDisplayText(entry.significado || entry.glossario || entry.definicao_curta || "Significado não disponível.");
  const explicacao = cleanDisplayText(entry.explicacao || "");
  const related = findRelatedTexts(entry, compact ? 4 : 10);
  const referencias = Array.isArray(entry.referencias) ? entry.referencias.slice(0, compact ? 4 : 10) : [];

  const originalHtml = `
    <section class="strong-block clean original-only">
      <h4>Original</h4>
      <p class="original-word">${escapeHtml(entry.original || "")}</p>
      ${entry.transliteracao ? `<p><strong>Transliteração:</strong> ${escapeHtml(entry.transliteracao)}</p>` : ""}
      ${entry.pronuncia ? `<p><strong>Pronúncia:</strong> ${escapeHtml(entry.pronuncia)}</p>` : ""}
      <p><strong>Idioma:</strong> ${escapeHtml(entry.idioma || "Strong")}</p>
    </section>
  `;

  const meaningHtml = `
    <section class="strong-block clean meaning-only">
      <h4>Significado</h4>
      <p>${escapeHtml(significado)}</p>
    </section>
  `;

  const explanationHtml = explicacao
    ? `
      <section class="strong-block clean explanation-only">
        <h4>Explicação</h4>
        <p>${escapeHtml(explicacao)}</p>
      </section>
    `
    : "";

  const referencesHtml = `
    <section class="strong-block clean refs-only">
      <h4>Referências bíblicas</h4>
      ${renderStrongReferences(referencias, related, compact)}
    </section>
  `;

  if (compact) {
    return `
      <div class="strong-mini-card simple-strong-card">
        <header class="strong-mini-head">
          <h3>${escapeHtml(titulo)}</h3>
          <p class="original">${escapeHtml(originalLine)}</p>
        </header>
        ${originalHtml}
        ${meaningHtml}
        ${explanationHtml}
        ${referencesHtml}
      </div>
    `;
  }

  return `
    <article class="strong-entry-card simple-strong-card">
      <header class="strong-entry-head refined-head">
        <div>
          <span class="strong-kicker">${escapeHtml(entry.codigo || "Strong")}</span>
          <h3>${escapeHtml(entry.significado || entry.glossario || "Strong")}</h3>
        </div>
      </header>
      ${originalHtml}
      ${meaningHtml}
      ${explanationHtml}
      ${referencesHtml}
    </article>
  `;
}

function renderStrongReferences(referencias, related = [], compact = false) {
  const cards = [];

  for (const label of referencias || []) {
    const target = resolveReference(label);
    if (target) cards.push(target);
  }

  for (const verse of related || []) {
    const item = {
      bookId: verse.bookId,
      chapter: verse.chapter,
      verse: verse.verse,
      title: `${verse.book} ${verse.chapter}:${verse.verse}`,
      text: verse.text || "",
    };
    const key = `${item.bookId}:${item.chapter}:${item.verse}`;
    if (!cards.some((card) => `${card.bookId}:${card.chapter}:${card.verse}` === key)) {
      cards.push(item);
    }
  }

  const limit = compact ? 4 : 10;
  const output = cards.slice(0, limit);

  if (!output.length) {
    return `<p class="meta">Nenhuma referência encontrada automaticamente para este verbete.</p>`;
  }

  return `
    <div class="strong-ref-list biblical-ref-buttons">
      ${output.map((target) => `
        <button class="strong-ref-result" type="button" data-strong-ref-go="1" data-book-id="${target.bookId}" data-chapter="${target.chapter}" data-verse="${target.verse}">
          <strong>${escapeHtml(target.title)}</strong>
          ${compact ? "" : `<span>${escapeHtml(target.text)}</span>`}
        </button>
      `).join("")}
    </div>
  `;
}


const BOOK_ABBREV_TO_ID = new Map(Object.entries({
  gen:1, ge:1, gn:1, exo:2, ex:2, lev:3, le:3, num:4, nu:4, deu:5, de:5, dt:5,
  jos:6, josh:6, jdg:7, judg:7, rut:8, ruth:8, "1sa":9, "1sam":9, "2sa":10, "2sam":10,
  "1ki":11, "1kgs":11, "2ki":12, "2kgs":12, "1ch":13, "1chr":13, "2ch":14, "2chr":14,
  ezr:15, neh:16, est:17, job:18, psa:19, ps:19, pro:20, prov:20, ecc:21, sng:22, song:22,
  isa:23, jer:24, lam:25, eze:26, ezek:26, dan:27, hos:28, joe:29, joel:29, amo:30, oba:31,
  jon:32, mic:33, nah:34, hab:35, zep:36, hag:37, zec:38, zech:38, mal:39,
  mat:40, mt:40, mrk:41, mark:41, mk:41, luk:42, luke:42, lk:42, jhn:43, john:43, jo:43,
  act:44, acts:44, rom:45, "1co":46, "1cor":46, "2co":47, "2cor":47, gal:48, eph:49,
  php:50, phil:50, col:51, "1th":52, "1the":52, "2th":53, "2the":53, "1ti":54, "1tim":54,
  "2ti":55, "2tim":55, tit:56, phm:57, heb:58, jas:59, jam:59, "1pe":60, "1pet":60,
  "2pe":61, "2pet":61, "1jn":62, "1jhn":62, "2jn":63, "2jhn":63, "3jn":64, "3jhn":64,
  jud:65, jude:65, rev:66, re:66, ap:66
}));

function resolveReference(label = "") {
  const raw = String(label || "").trim();
  const match = raw.match(/\b(1?2?3?\s?[A-Za-z]{2,5})\.?\s*(\d+)[.:](\d+)/i);
  if (!match) return null;

  const abbr = match[1].toLowerCase().replace(/\s+/g, "");
  const bookId = BOOK_ABBREV_TO_ID.get(abbr);
  const chapter = Number(match[2]);
  const verse = Number(match[3]);
  if (!bookId || !chapter || !verse) return null;

  const found = getFlatVerses().find((v) => Number(v.bookId) === bookId && Number(v.chapter) === chapter && Number(v.verse) === verse);
  if (!found) return null;

  return {
    bookId,
    chapter,
    verse,
    title: `${found.book} ${chapter}:${verse}`,
    text: found.text || "",
  };
}

function attachStrongReferenceClicks(container) {
  container.querySelectorAll("[data-strong-ref-go]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const sourceVerse = activePopupAnchor?.closest(".verse");
      const source = sourceVerse ? {
        bookId: Number(sourceVerse.dataset.bookId),
        chapter: Number(sourceVerse.dataset.chapter),
        verse: Number(sourceVerse.dataset.verse),
      } : null;
      popup().classList.add("hidden");
      activePopupAnchor = null;
      activateReaderPage();
      goToWithReturn(button.dataset.bookId, button.dataset.chapter, button.dataset.verse, source);
    });
  });
}

function cleanDisplayText(text) {
  return String(text || "")
    .replace(/\b\d+[a-z]?\)\s*/gi, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

function findRelatedTexts(entry, limit = 18) {
  const terms = buildRelatedTerms(entry);
  if (!terms.length) return [];

  return getFlatVerses()
    .map((verse) => {
      const text = normalize(verse.text);
      let score = 0;
      const matched = [];

      terms.forEach((term) => {
        const n = normalize(term);
        if (!n || n.length < 3) return;
        const regex = new RegExp(`(^|\\s)${escapeRegex(n)}(\\s|$)`, "i");
        if (regex.test(text) || text.includes(n)) {
          score += n.length > 5 ? 8 : 4;
          matched.push(term);
        }
      });

      return { ...verse, score, matched: Array.from(new Set(matched)) };
    })
    .filter((verse) => verse.score > 0)
    .sort((a, b) => b.score - a.score || a.bookId - b.bookId || a.chapter - b.chapter || a.verse - b.verse)
    .slice(0, limit);
}

function buildRelatedTerms(entry) {
  const text = `${entry.glossario || ""} ${entry.definicao_curta || ""}`;
  const tokens = normalize(text)
    .split(" ")
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));

  const main = String(entry.glossario || "")
    .split(/[;,/()\-]/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);

  return Array.from(new Set([...main, ...tokens.slice(0, 8)]));
}

function renderRelatedTexts(related) {
  if (!related.length) {
    return `
      <h4>Textos relacionados</h4>
      <p class="meta">Nenhum texto relacionado encontrado automaticamente.</p>
    `;
  }

  return `
    <h4>Textos relacionados</h4>
    <div class="related-texts">
      ${related.map((verse) => `
        <button class="related-text" type="button" data-related-go="1" data-book-id="${verse.bookId}" data-chapter="${verse.chapter}" data-verse="${verse.verse}">
          <strong>${escapeHtml(verse.book)} ${verse.chapter}:${verse.verse}</strong>
          <span>${escapeHtml(verse.text)}</span>
        </button>
      `).join("")}
    </div>
  `;
}

function attachStrongCodeClicks(container) {
  container.querySelectorAll("[data-strong-result]").forEach((button) => {
    button.addEventListener("click", () => loadStrongDetails(button.dataset.strongResult));
  });
}

function attachRelatedTextClicks(container) {
  container.querySelectorAll("[data-related-go]").forEach((button) => {
    button.addEventListener("click", () => {
      activateReaderPage();
      goToWithReturn(button.dataset.bookId, button.dataset.chapter, button.dataset.verse);
    });
  });
}

function activateReaderPage() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === "reader");
  });

  document.querySelectorAll(".page").forEach((section) => {
    section.classList.toggle("active", section.id === "page-reader");
  });
}

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function highlightSmall(text, query) {
  let safe = escapeHtml(text || "");
  const tokens = normalize(query).split(" ").filter((t) => t.length >= 3).slice(0, 4);

  tokens.forEach((token) => {
    safe = safe.replace(new RegExp(`(${escapeRegex(token)})`, "giu"), `<mark>$1</mark>`);
  });

  return safe;
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeRegex(text) {
  return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const STOPWORDS = new Set([
  "de", "do", "da", "dos", "das", "para", "por", "com", "sem", "uma", "uns", "umas", "que", "como", "mais", "menos", "este", "esta", "isto", "esse", "essa", "isso", "aquele", "aquela", "tambem", "também", "quando", "onde", "pode", "refere", "sentido", "principal", "biblico", "bíblico"
]);
