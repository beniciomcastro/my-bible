// ===============================
// Bible Viva - Global State
// ===============================

const STORAGE_KEY = "bible_viva_state";

const DEFAULT_STATE = {
  currentBook: 1,
  currentChapter: 1,

  currentVerse: null,

  page: "reader",

  searchQuery: "",
  searchResults: [],

  testamentFilter: "all",

  strongSearch: "",

  selectedStrong: null,

  popup: {
    open: false,
    code: null,
    x: 0,
    y: 0,
  },
};

let state = loadState();

// ===============================

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return structuredClone(DEFAULT_STATE);

    return {
      ...structuredClone(DEFAULT_STATE),

      ...JSON.parse(saved),
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

// ===============================

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,

    JSON.stringify(state),
  );
}

// ===============================

export function getState() {
  return state;
}

// ===============================

export function setState(partial) {
  state = {
    ...state,

    ...partial,
  };

  saveState();
}

// ===============================

export function setBook(book) {
  state.currentBook = Number(book);

  state.currentChapter = 1;

  saveState();
}

// ===============================

export function setChapter(chapter) {
  state.currentChapter = Number(chapter);

  saveState();
}

// ===============================

export function setPage(page) {
  state.page = page;

  saveState();
}

// ===============================

export function setSearch(query) {
  state.searchQuery = query;

  saveState();
}

// ===============================

export function setSearchResults(results) {
  state.searchResults = results;

  saveState();
}

// ===============================

export function setStrongSearch(query) {
  state.strongSearch = query;

  saveState();
}

// ===============================

export function setSelectedStrong(code) {
  state.selectedStrong = code;

  saveState();
}

// ===============================

export function openPopup(code, x, y) {
  state.popup = {
    open: true,

    code,

    x,

    y,
  };

  saveState();
}

// ===============================

export function closePopup() {
  state.popup = {
    open: false,

    code: null,

    x: 0,

    y: 0,
  };

  saveState();
}

// ===============================

export function setLastVerse(verse) {
  state.currentVerse = verse;

  saveState();
}

// ===============================

export function setTestamentFilter(filter) {
  state.testamentFilter = filter;

  saveState();
}

// ===============================

export function resetState() {
  state = structuredClone(DEFAULT_STATE);

  saveState();
}
