import { getState, setSearch, setSearchResults, setTestamentFilter, setPage } from "./state.js";
import { getFlatVerses, goTo } from "./bible.js";

const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 80;
const DEBOUNCE_MS = 180;

let debounceTimer = null;

const STOPWORDS = new Set([
  "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das",
  "e", "em", "no", "na", "nos", "nas", "por", "para", "com", "sem", "que", "se", "ao",
  "aos", "à", "às", "lhe", "lhes", "me", "te", "vos", "sua", "seu", "suas", "seus",
  "ele", "ela", "eles", "elas", "este", "esta", "isto", "isso", "aquele", "aquela", "não",
  "sim", "mais", "mas", "também", "como", "quando", "onde", "porque", "pois", "foi", "era"
]);

export function initSearch() {
  const input = document.getElementById("searchInput");
  const filter = document.getElementById("testamentFilter");
  const button = document.getElementById("searchBtn");

  const state = getState();
  input.value = state.searchQuery || "";
  filter.value = state.testamentFilter || "all";

  button.addEventListener("click", runSearch);

  input.addEventListener("input", () => {
    setSearch(input.value);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runSearch, DEBOUNCE_MS);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") runSearch();
  });

  filter.addEventListener("change", () => {
    setTestamentFilter(filter.value);
    runSearch();
  });

  renderSearchResults(state.searchResults || [], state.searchQuery || "");

  if ((state.searchQuery || "").trim().length >= MIN_QUERY_LENGTH && !(state.searchResults || []).length) {
    runSearch();
  }
}

function runSearch() {
  const input = document.getElementById("searchInput");
  const filter = document.getElementById("testamentFilter");

  const query = input.value.trim();
  const testament = filter.value;

  setSearch(query);
  setTestamentFilter(testament);

  if (query.length < MIN_QUERY_LENGTH) {
    setSearchResults([]);
    renderEmpty(query ? "Digite pelo menos 2 caracteres." : "Digite uma palavra ou frase para pesquisar.");
    return;
  }

  const results = searchBible(query, testament);
  setSearchResults(results);
  renderSearchResults(results, query);
}

function searchBible(query, testament = "all") {
  const normalizedQuery = normalize(query);
  const queryTokens = tokenize(query);
  const phrase = normalizedQuery;

  return getFlatVerses()
    .filter((verse) => testament === "all" || verse.testament === testament)
    .map((verse) => {
      const normalizedText = normalize(verse.text);
      const textTokens = tokenize(verse.text);
      const score = calculateScore({ normalizedText, textTokens, queryTokens, phrase, verse, query });
      return { ...verse, score, snippet: makeSnippet(verse.text, queryTokens, phrase) };
    })
    .filter((verse) => verse.score > 0)
    .sort((a, b) => b.score - a.score || a.bookId - b.bookId || a.chapter - b.chapter || a.verse - b.verse)
    .slice(0, MAX_RESULTS);
}

function calculateScore({ normalizedText, textTokens, queryTokens, phrase, verse, query }) {
  let score = 0;

  if (normalizedText.includes(phrase)) {
    score += phrase.includes(" ") ? 80 : 32;
  }

  const tokenCounts = new Map();
  textTokens.forEach((token) => tokenCounts.set(token, (tokenCounts.get(token) || 0) + 1));

  let matchedTokens = 0;

  queryTokens.forEach((token) => {
    const count = tokenCounts.get(token) || 0;

    if (count > 0) {
      matchedTokens += 1;
      score += 18 + Math.min(count, 4) * 3;
    } else {
      const partial = textTokens.some((t) => t.length >= 4 && token.length >= 4 && t.includes(token));
      if (partial) score += 5;
    }
  });

  if (queryTokens.length > 1 && matchedTokens === queryTokens.length) score += 30;
  if (queryTokens.length > 1 && matchedTokens > 0) score += matchedTokens * 4;

  const referenceQuery = normalize(query).replace(/\s+/g, " ");
  const reference = normalize(`${verse.book} ${verse.chapter}:${verse.verse}`);
  if (reference.includes(referenceQuery)) score += 60;

  const title = normalize(`${verse.book} ${verse.chapter}`);
  if (title.includes(referenceQuery)) score += 18;

  return score;
}

function renderSearchResults(results, query) {
  const container = document.getElementById("searchResults");

  if (!query || query.trim().length < MIN_QUERY_LENGTH) {
    renderEmpty("Digite uma palavra ou frase para pesquisar.");
    return;
  }

  if (!results.length) {
    renderEmpty("Nenhum versículo encontrado para essa pesquisa.");
    return;
  }

  container.innerHTML = `
    <div class="search-summary">
      <strong>${results.length}</strong> resultado${results.length > 1 ? "s" : ""} mais relevante${results.length > 1 ? "s" : ""}
    </div>
    ${results.map((verse) => renderResultCard(verse, query)).join("")}
  `;

  container.querySelectorAll("[data-go-result]").forEach((card) => {
    card.addEventListener("click", () => {
      setPage("reader");
      activateReaderPage();
      goTo(card.dataset.bookId, card.dataset.chapter, card.dataset.verse);
    });
  });
}

function renderResultCard(verse, query) {
  const reference = `${verse.book} ${verse.chapter}:${verse.verse}`;
  const text = verse.snippet || verse.text;

  return `
    <button class="result-card" type="button" data-go-result="1" data-book-id="${verse.bookId}" data-chapter="${verse.chapter}" data-verse="${verse.verse}">
      <strong>${escapeHtml(reference)}</strong>
      <p>${highlightText(text, query)}</p>
      <span class="result-meta">${verse.testament === "AT" ? "Antigo Testamento" : "Novo Testamento"}</span>
    </button>
  `;
}

function renderEmpty(message) {
  document.getElementById("searchResults").innerHTML = `<div class="empty">${escapeHtml(message)}</div>`;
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
    .normalize("NFC")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{M}0-9: ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text) {
  return normalize(text)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function makeSnippet(text, queryTokens, phrase) {
  const original = String(text || "");
  const lower = original.toLowerCase().normalize("NFC");

  let index = -1;

  if (phrase && phrase.length >= MIN_QUERY_LENGTH) {
    index = lower.indexOf(phrase.toLowerCase());
  }

  if (index === -1) {
    const token = queryTokens.find((t) => lower.includes(t.toLowerCase()));
    if (token) index = lower.indexOf(token.toLowerCase());
  }

  if (index === -1 || original.length <= 260) return original;

  const start = Math.max(0, index - 90);
  const end = Math.min(original.length, index + 170);

  return `${start > 0 ? "..." : ""}${original.slice(start, end)}${end < original.length ? "..." : ""}`;
}

function highlightText(text, query) {
  let safe = escapeHtml(text);
  const tokens = tokenize(query).sort((a, b) => b.length - a.length);

  tokens.forEach((token) => {
    const escaped = escapeRegex(escapeHtml(token));
    if (!escaped) return;
    const regex = new RegExp(`(${escaped})`, "giu");
    safe = safe.replace(regex, `<mark>$1</mark>`);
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
