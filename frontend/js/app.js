import { getState, setPage } from "./state.js";
import { initBible } from "./bible.js";
import { initStrong } from "./strong.js";
import { initReferences } from "./references.js";
import { initSearch } from "./search.js";

document.addEventListener("DOMContentLoaded", async () => {
  try {
    initNavigation();
    restorePage();

    await initBible();
    initStrong();
    initReferences();
    initSearch();
  } catch (error) {
    document.body.innerHTML = `
      <div style="padding:30px;color:white;font-family:Arial">
        <h1>Erro ao iniciar</h1>
        <p>${error.message}</p>
      </div>
    `;
  }
});

function initNavigation() {
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const page = button.dataset.page;
      setPage(page);
      showPage(page);
    });
  });
}

function restorePage() {
  const state = getState();
  showPage(state.page || "reader");
}

function showPage(page) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });

  document.querySelectorAll(".page").forEach((section) => {
    section.classList.toggle("active", section.id === `page-${page}`);
  });
}
