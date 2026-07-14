import { loadBible } from "./api.js";
import { getState, setBook, setChapter } from "./state.js";
import { getStrongCodeForWord } from "./strongMap.js";
import { ensureChapterTranslation, getSavedChapterTranslation, isChapterTranslationEnabled, preloadAdjacentTranslations, setTranslationRenderCallback, setTranslationStatusCallback, toggleChapterTranslation } from "./translate.js";

let bible = null;
let flatVerses = [];

export async function initBible() {
  const raw = await loadBible();
  bible = normalizeBible(raw);
  flatVerses = flattenBible(bible);

  fixSavedState();
  populateBooks();
  renderCurrentChapter();

  document.getElementById("bookSelect").addEventListener("change", changeBook);
  document.getElementById("chapterSelect").addEventListener("change", changeChapter);
  document.getElementById("prevChapterBtn").addEventListener("click", previousChapter);
  document.getElementById("nextChapterBtn").addEventListener("click", nextChapter);
  // Tradução de capítulo não fica mais como botão na leitura.
  setTranslationRenderCallback(renderCurrentChapter);
  setTranslationStatusCallback(updateTranslationStatus);
}

function normalizeBible(raw) {
  if (raw?.books) return raw;

  const booksMap = new Map();

  raw.forEach((v) => {
    if (!booksMap.has(v.bookId)) {
      booksMap.set(v.bookId, {
        id: Number(v.bookId),
        name: v.book,
        abbrev: v.abbrev || "",
        testament: v.testament || "",
        chapters: [],
      });
    }

    const book = booksMap.get(v.bookId);
    let chapter = book.chapters.find((c) => Number(c.chapter) === Number(v.chapter));

    if (!chapter) {
      chapter = { chapter: Number(v.chapter), verses: [] };
      book.chapters.push(chapter);
    }

    chapter.verses.push({
      id: v.id || `${v.bookId}.${v.chapter}.${v.verse}`,
      bookId: Number(v.bookId),
      book: v.book,
      testament: v.testament || book.testament || "",
      chapter: Number(v.chapter),
      verse: Number(v.verse),
      text: v.text,
    });
  });

  const books = Array.from(booksMap.values()).sort((a, b) => a.id - b.id);

  books.forEach((book) => {
    book.chapters.sort((a, b) => a.chapter - b.chapter);
    book.chapters.forEach((chapter) => {
      chapter.verses.sort((a, b) => a.verse - b.verse);
    });
  });

  return { books };
}

function flattenBible(source) {
  const items = [];
  source.books.forEach((book) => {
    book.chapters.forEach((chapter) => {
      chapter.verses.forEach((verse) => {
        items.push({
          ...verse,
          bookId: book.id,
          book: book.name,
          testament: book.testament || verse.testament || "",
          chapter: chapter.chapter,
        });
      });
    });
  });
  return items;
}

function fixSavedState() {
  const state = getState();
  const bookExists = bible.books.some((b) => Number(b.id) === Number(state.currentBook));

  if (!bookExists) {
    setBook(1);
    setChapter(1);
    return;
  }

  const book = bible.books.find((b) => Number(b.id) === Number(getState().currentBook));
  const chapterExists = book.chapters.some((c) => Number(c.chapter) === Number(getState().currentChapter));

  if (!chapterExists) setChapter(1);
}

function currentBook() {
  return bible.books.find((b) => Number(b.id) === Number(getState().currentBook));
}

function currentChapter() {
  const book = currentBook();
  return book.chapters.find((c) => Number(c.chapter) === Number(getState().currentChapter));
}

function populateBooks() {
  const select = document.getElementById("bookSelect");
  select.innerHTML = "";

  bible.books.forEach((book) => {
    const option = document.createElement("option");
    option.value = book.id;
    option.textContent = book.name;
    select.appendChild(option);
  });

  select.value = getState().currentBook;
  populateChapters();
}

function populateChapters() {
  const select = document.getElementById("chapterSelect");
  const book = currentBook();

  select.innerHTML = "";

  book.chapters.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = chapter.chapter;
    option.textContent = chapter.chapter;
    select.appendChild(option);
  });

  select.value = getState().currentChapter;
}

export function renderCurrentChapter() {
  const book = currentBook();
  const chapter = currentChapter();

  document.getElementById("chapterTitle").textContent = `${book.name} ${chapter.chapter}`;
  document.getElementById("lastReadingLabel").textContent = `${book.name} ${chapter.chapter}`;
  document.getElementById("bookSelect").value = book.id;

  populateChapters();

  const container = document.getElementById("versesContainer");
  container.innerHTML = "";

  chapter.verses.forEach((verse) => {
    const verseEl = document.createElement("span");
    verseEl.className = "verse";
    verseEl.dataset.verse = verse.verse;
    verseEl.dataset.refId = verse.id || `${book.id}.${chapter.chapter}.${verse.verse}`;
    verseEl.dataset.bookId = book.id;
    verseEl.dataset.chapter = chapter.chapter;

    const number = document.createElement("span");
    number.className = "verse-number";
    number.textContent = verse.verse;

    const text = document.createElement("span");
    text.className = "verse-text";
    const translated = isChapterTranslationEnabled() ? getTranslatedVerseText(book.id, chapter.chapter, verse) : null;
    renderWords(text, translated || verse.text, book.testament || verse.testament || "AT");

    const refs = document.createElement("button");
    refs.className = "ref-btn";
    refs.type = "button";
    refs.dataset.refsFor = verse.id || `${book.id}.${chapter.chapter}.${verse.verse}`;
    refs.textContent = "refs";

    verseEl.appendChild(number);
    verseEl.appendChild(text);
    verseEl.appendChild(refs);

    container.appendChild(verseEl);
    container.append(" ");
  });

  renderBottomNav(container);
  updateNavigationButtons();
  updateTranslationButton();

  if (isChapterTranslationEnabled()) {
    ensureChapterTranslation(getCurrentChapterData()).catch(() => {});
    preloadAdjacentTranslations(getAdjacentChapterData());
  }

  renderReturnButton();
}

function setupTranslationButton() {
  if (document.getElementById("translateChapterBtn")) return;

  const toolbar = document.querySelector("#page-reader .toolbar");
  const button = document.createElement("button");
  button.id = "translateChapterBtn";
  button.type = "button";
  button.textContent = "Ver tradução";
  button.addEventListener("click", async () => {
    const active = toggleChapterTranslation();
    updateTranslationButton();

    if (active) {
      const current = getCurrentChapterData();
      button.disabled = true;
      button.textContent = "Carregando...";
      try {
        await ensureChapterTranslation(current);
        preloadAdjacentTranslations(getAdjacentChapterData());
      } catch (error) {
        alert("Não foi possível traduzir agora. Aguarde o LibreTranslate iniciar e tente novamente.");
      } finally {
        button.disabled = false;
        updateTranslationButton();
      }
    }

    renderCurrentChapter();
  });

  toolbar.appendChild(button);
  updateTranslationButton();
}


function updateTranslationStatus(message) {
  let box = document.getElementById("translationStatus");
  if (!box) {
    const toolbar = document.querySelector("#page-reader .toolbar");
    box = document.createElement("div");
    box.id = "translationStatus";
    box.className = "translation-status";
    toolbar?.appendChild(box);
  }
  box.textContent = message || "";
  box.classList.toggle("visible", Boolean(message));
}

function updateTranslationButton() {
  const button = document.getElementById("translateChapterBtn");
  if (!button) return;
  button.textContent = isChapterTranslationEnabled() ? "Ver original" : "Ver tradução";
  button.classList.toggle("active-translation", isChapterTranslationEnabled());
}

function getTranslatedVerseText(bookId, chapterNumber, verse) {
  const map = getSavedChapterTranslation(bookId, chapterNumber);
  return map?.get(Number(verse.verse)) || null;
}

function getCurrentChapterData() {
  const book = currentBook();
  const chapter = currentChapter();
  return {
    bookId: book.id,
    book: book.name,
    chapter: chapter.chapter,
    verses: chapter.verses,
  };
}

function getChapterData(bookId, chapterNumber) {
  const book = bible.books.find((b) => Number(b.id) === Number(bookId));
  if (!book) return null;
  const chapter = book.chapters.find((c) => Number(c.chapter) === Number(chapterNumber));
  if (!chapter) return null;
  return { bookId: book.id, book: book.name, chapter: chapter.chapter, verses: chapter.verses };
}

function getAdjacentChapterData() {
  const state = getState();
  const book = currentBook();
  const list = [getCurrentChapterData()];

  if (Number(state.currentChapter) > 1) {
    list.push(getChapterData(book.id, Number(state.currentChapter) - 1));
  } else if (Number(book.id) > 1) {
    const previousBook = bible.books.find((b) => Number(b.id) === Number(book.id) - 1);
    list.push(getChapterData(previousBook.id, previousBook.chapters.length));
  }

  if (Number(state.currentChapter) < book.chapters.length) {
    list.push(getChapterData(book.id, Number(state.currentChapter) + 1));
  } else if (Number(book.id) < bible.books.length) {
    const nextBook = bible.books.find((b) => Number(b.id) === Number(book.id) + 1);
    list.push(getChapterData(nextBook.id, 1));
  }

  return list;
}

function renderWords(container, text, testament) {
  const parts = String(text).match(/[\p{L}\p{M}]+|[^\p{L}\p{M}]+/gu) || [];

  parts.forEach((part) => {
    if (/^[\p{L}\p{M}]+$/u.test(part)) {
      const word = document.createElement("span");
      word.className = "word";
      word.dataset.word = part;
      word.textContent = part;

      const code = getStrongCodeForWord(part, testament);
      if (code) {
        word.classList.add("has-strong");
        word.dataset.strong = code;
      }

      container.appendChild(word);
    } else {
      container.append(part);
    }
  });
}

function renderBottomNav(container) {
  const nav = document.createElement("div");
  nav.className = "chapter-bottom-nav";

  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "bottom-nav-btn";
  prev.textContent = "← Capítulo anterior";
  prev.disabled = isFirstChapterOfBible();
  prev.addEventListener("click", previousChapter);

  const next = document.createElement("button");
  next.type = "button";
  next.className = "bottom-nav-btn primary";
  next.textContent = "Próximo capítulo →";
  next.disabled = isLastChapterOfBible();
  next.addEventListener("click", nextChapter);

  nav.appendChild(prev);
  nav.appendChild(next);
  container.appendChild(nav);
}

function isFirstChapterOfBible() {
  const state = getState();
  const book = currentBook();
  return Number(book.id) === 1 && Number(state.currentChapter) === 1;
}

function isLastChapterOfBible() {
  const state = getState();
  const book = currentBook();
  return Number(book.id) === bible.books.length && Number(state.currentChapter) === book.chapters.length;
}

function updateNavigationButtons() {
  document.getElementById("prevChapterBtn").disabled = isFirstChapterOfBible();
  document.getElementById("nextChapterBtn").disabled = isLastChapterOfBible();
}

function previousChapter() {
  const state = getState();
  const book = currentBook();

  if (Number(state.currentChapter) > 1) {
    setChapter(Number(state.currentChapter) - 1);
  } else {
    if (Number(book.id) === 1) return;

    const previousBook = bible.books.find((b) => Number(b.id) === Number(book.id) - 1);
    setBook(previousBook.id);
    setChapter(previousBook.chapters.length);
  }

  renderCurrentChapter();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function nextChapter() {
  const state = getState();
  const book = currentBook();

  if (Number(state.currentChapter) < book.chapters.length) {
    setChapter(Number(state.currentChapter) + 1);
  } else {
    if (Number(book.id) === bible.books.length) return;

    const nextBook = bible.books.find((b) => Number(b.id) === Number(book.id) + 1);
    setBook(nextBook.id);
    setChapter(1);
  }

  renderCurrentChapter();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function changeBook(event) {
  setBook(Number(event.target.value));
  renderCurrentChapter();
}

function changeChapter(event) {
  setChapter(Number(event.target.value));
  renderCurrentChapter();
}

export function getBible() {
  return bible;
}

export function getFlatVerses() {
  return flatVerses;
}

export function findVerseById(id) {
  return flatVerses.find((v) => String(v.id) === String(id));
}

export function getCurrentVerseByNumber(verseNumber) {
  const book = currentBook();
  const chapter = currentChapter();
  const verse = chapter.verses.find((v) => Number(v.verse) === Number(verseNumber));
  if (!verse) return null;
  return {
    ...verse,
    bookId: book.id,
    book: book.name,
    testament: book.testament || verse.testament || "",
    chapter: chapter.chapter,
  };
}


const RETURN_KEY = "bible_viva_return_location";

function currentVisibleVerseNumber() {
  const verses = Array.from(document.querySelectorAll(".verse"));
  const viewportMiddle = window.innerHeight / 2;
  let best = null;
  let bestDistance = Infinity;

  verses.forEach((el) => {
    const rect = el.getBoundingClientRect();
    const distance = Math.abs((rect.top + rect.bottom) / 2 - viewportMiddle);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = Number(el.dataset.verse);
    }
  });

  return best;
}

function saveReturnLocation(source = null) {
  const state = getState();
  const location = source || {
    bookId: Number(state.currentBook),
    chapter: Number(state.currentChapter),
    verse: currentVisibleVerseNumber(),
  };
  sessionStorage.setItem(RETURN_KEY, JSON.stringify(location));
}

function renderReturnButton() {
  document.getElementById("returnToPreviousText")?.remove();
  const raw = sessionStorage.getItem(RETURN_KEY);
  if (!raw) return;

  const button = document.createElement("button");
  button.id = "returnToPreviousText";
  button.type = "button";
  button.className = "return-text-btn";
  button.textContent = "← Voltar ao texto anterior";
  button.addEventListener("click", () => {
    const saved = JSON.parse(sessionStorage.getItem(RETURN_KEY) || "null");
    sessionStorage.removeItem(RETURN_KEY);
    button.remove();
    if (saved) goTo(saved.bookId, saved.chapter, saved.verse);
  });
  document.body.appendChild(button);
}

export function goToWithReturn(bookId, chapter, verse = null, source = null) {
  saveReturnLocation(source);
  goTo(bookId, chapter, verse);
  renderReturnButton();
}

export function goTo(bookId, chapter, verse = null) {
  setBook(Number(bookId));
  setChapter(Number(chapter));
  renderCurrentChapter();

  if (verse !== null) {
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-verse="${verse}"]`);
      if (!el) return;

      el.classList.add("highlight");
      el.scrollIntoView({ behavior: "smooth", block: "center" });

      setTimeout(() => el.classList.remove("highlight"), 2800);
    });
  }
}
