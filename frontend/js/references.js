import { getCurrentVerseByNumber, getFlatVerses, goToWithReturn } from "./bible.js";

const STOPWORDS = new Set([
  "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das", "e", "em", "no", "na", "nos", "nas", "por", "para", "com", "sem", "que", "se", "ao", "aos", "à", "às", "lhe", "lhes", "me", "te", "vos", "sua", "seu", "suas", "seus", "ele", "ela", "eles", "elas", "este", "esta", "isto", "isso", "aquele", "aquela", "não", "sim", "mais", "mas", "também", "como", "quando", "onde", "porque", "pois", "foi", "era", "ser", "são", "há", "havia", "todo", "toda", "todos", "todas"
]);

const popup = () => document.getElementById("strongPopup");
let activeReferenceAnchor = null;
let popupRaf = null;

export function initReferences() {
  document.addEventListener("click", handleReferenceClick);
  window.addEventListener("scroll", scheduleReferenceReposition, { passive: true, capture: true });
  window.addEventListener("resize", scheduleReferenceReposition);
  document.addEventListener("bible-popup-open", (event) => {
    if (event.detail?.owner !== "references") activeReferenceAnchor = null;
  });
}

function scheduleReferenceReposition() {
  if (popupRaf) return;
  popupRaf = requestAnimationFrame(() => {
    popupRaf = null;
    repositionReferencePopup();
  });
}

function repositionReferencePopup() {
  const box = popup();
  if (!activeReferenceAnchor || box.classList.contains("hidden") || box.dataset.owner !== "references") return;

  const rect = activeReferenceAnchor.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > window.innerHeight) {
    box.classList.add("hidden");
    activeReferenceAnchor = null;
    return;
  }
  positionPopup(rect);
}

function handleReferenceClick(event) {
  const button = event.target.closest("[data-refs-for]");
  if (!button) return;

  event.preventDefault();
  event.stopPropagation();

  const verseEl = button.closest(".verse");
  const verseNumber = verseEl?.dataset.verse;
  const verse = getCurrentVerseByNumber(verseNumber);
  if (!verse) return;

  activeReferenceAnchor = button;
  const box = popup();
  box.dataset.owner = "references";
  document.dispatchEvent(new CustomEvent("bible-popup-open", { detail: { owner: "references" } }));

  const refs = findRelatedVerses(verse, 8);
  showReferencesPopup(verse, refs, button.getBoundingClientRect());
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

function keywords(text) {
  return normalize(text)
    .split(" ")
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

function findRelatedVerses(source, limit = 8) {
  const sourceWords = keywords(source.text);
  const sourceSet = new Set(sourceWords);
  if (!sourceSet.size) return [];

  return getFlatVerses()
    .filter((v) => String(v.id) !== String(source.id))
    .map((v) => {
      const targetWords = keywords(v.text);
      let score = 0;
      targetWords.forEach((word) => {
        if (sourceSet.has(word)) score += 4;
      });
      if (v.bookId === source.bookId) score -= 1;
      if (v.testament === source.testament) score += 0.5;
      return { ...v, score };
    })
    .filter((v) => v.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function showReferencesPopup(source, refs, rect) {
  const box = popup();
  const title = `${source.book} ${source.chapter}:${source.verse}`;

  box.innerHTML = `
    <div class="reference-popup-content">
      <header class="reference-popup-header">
        <h3>Referências</h3>
        <p>${escapeHtml(title)}</p>
      </header>
      ${refs.length ? `
        <div class="ref-list">
          ${refs.map((ref) => `
            <button class="ref-result" type="button"
              data-go-book="${ref.bookId}"
              data-go-chapter="${ref.chapter}"
              data-go-verse="${ref.verse}">
              <strong>${escapeHtml(ref.book)} ${ref.chapter}:${ref.verse}</strong>
              <span>${escapeHtml(ref.text)}</span>
            </button>
          `).join("")}
        </div>
      ` : `<p class="empty">Nenhuma referência relacionada encontrada automaticamente.</p>`}
    </div>
  `;

  box.classList.remove("hidden");
  positionPopup(rect);

  box.querySelectorAll("[data-go-book]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sourceLocation = {
        bookId: Number(source.bookId),
        chapter: Number(source.chapter),
        verse: Number(source.verse),
      };
      box.classList.add("hidden");
      activeReferenceAnchor = null;
      goToWithReturn(btn.dataset.goBook, btn.dataset.goChapter, btn.dataset.goVerse, sourceLocation);
    });
  });
}

function positionPopup(rect) {
  const box = popup();
  const margin = 14;
  const gap = 10;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(520, viewportWidth - margin * 2);

  box.style.width = `${Math.max(290, width)}px`;
  box.style.maxHeight = "none";

  const naturalHeight = Math.min(box.scrollHeight || 500, viewportHeight - margin * 2);
  const below = viewportHeight - rect.bottom - gap - margin;
  const above = rect.top - gap - margin;
  const placeBelow = below >= Math.min(naturalHeight, 280) || below >= above;
  const available = Math.max(190, placeBelow ? below : above);
  const height = Math.min(naturalHeight, available);

  let left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(margin, Math.min(left, viewportWidth - width - margin));

  let top = placeBelow ? rect.bottom + gap : rect.top - height - gap;
  top = Math.max(margin, Math.min(top, viewportHeight - height - margin));

  box.style.left = `${Math.round(left)}px`;
  box.style.top = `${Math.round(top)}px`;
  box.style.maxHeight = `${Math.floor(height)}px`;
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
