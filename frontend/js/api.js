// ===============================
// Bíblia Viva - API Layer
// ===============================

const API_BASE = window.__API_BASE__ || "";

async function request(url, options = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.details || data?.error || "Erro na API.");
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export async function testBackend() {
  return request("/api/test");
}

export async function getStrong(code) {
  return request(`/api/generated/strong/${encodeURIComponent(code)}`);
}

export async function prepareStrong(code, retry = false) {
  return request(`/api/generated/strong/${encodeURIComponent(code)}`);
}

export async function searchStrong(query) {
  return request(`/api/generated/strong/search?q=${encodeURIComponent(query)}&limit=8`);
}

export async function translateWithGemini(payload) {
  return request("/api/translate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loadJson(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Erro ao carregar ${path}`);
  }

  return response.json();
}

export async function loadBible() {
  return loadJson("/data/bible.json");
}

export async function loadBooks() {
  return loadJson("/data/books.json");
}

export async function loadReferences() {
  return loadJson("/data/references.json");
}

export async function translateChapterWithGemini(payload) {
  return request("/api/translate/chapter", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getChapterTranslation(key) {
  return request(`/api/translate/chapter/${encodeURIComponent(key)}`);
}

export async function getGeneratedChapter(bookId, chapter) {
  return request(`/api/generated/chapter/${encodeURIComponent(bookId)}/${encodeURIComponent(chapter)}`);
}
