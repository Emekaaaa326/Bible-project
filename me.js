// ============================================================
// Linda's Script — Bible Quotes & Personal Reflections
// ============================================================

const API_BASE = "http://127.0.0.1:5001";

// ===== DEFAULT FALLBACK VERSES =====
const DEFAULT_BIBLE_QUOTES = [
  { id: 1, text: "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.", ref: "John 3:16", category: "love" },
  { id: 2, text: "I can do all this through him who gives me strength.", ref: "Philippians 4:13", category: "strength" },
  { id: 3, text: "Trust in the LORD with all your heart and lean not on your own understanding.", ref: "Proverbs 3:5", category: "faith" },
  { id: 4, text: "The LORD is my shepherd, I lack nothing.", ref: "Psalm 23:1", category: "peace" },
  { id: 5, text: "Be strong and courageous. Do not be afraid; do not be discouraged, for the LORD your God will be with you wherever you go.", ref: "Joshua 1:9", category: "strength" },
  { id: 6, text: "And now these three remain: faith, hope and love. But the greatest of these is love.", ref: "1 Corinthians 13:13", category: "love" },
  { id: 7, text: "For I know the plans I have for you, declares the LORD, plans to prosper you and not to harm you, plans to give you hope and a future.", ref: "Jeremiah 29:11", category: "hope" },
  { id: 8, text: "The fear of the LORD is the beginning of knowledge, but fools despise wisdom and instruction.", ref: "Proverbs 1:7", category: "wisdom" },
  { id: 9, text: "Peace I leave with you; my peace I give you. I do not give to you as the world gives. Do not let your hearts be troubled and do not be afraid.", ref: "John 14:27", category: "peace" },
  { id: 10, text: "Now faith is confidence in what we hope for and assurance about what we do not see.", ref: "Hebrews 11:1", category: "faith" },
  { id: 11, text: "But those who hope in the LORD will renew their strength. They will soar on wings like eagles.", ref: "Isaiah 40:31", category: "hope" },
  { id: 12, text: "Love is patient, love is kind. It does not envy, it does not boast, it is not proud.", ref: "1 Corinthians 13:4", category: "love" },
  { id: 13, text: "The LORD is my light and my salvation — whom shall I fear?", ref: "Psalm 27:1", category: "faith" },
  { id: 14, text: "If any of you lacks wisdom, you should ask God, who gives generously to all without finding fault.", ref: "James 1:5", category: "wisdom" },
  { id: 15, text: "Cast all your anxiety on him because he cares for you.", ref: "1 Peter 5:7", category: "peace" },
  { id: 16, text: "He has made everything beautiful in its time.", ref: "Ecclesiastes 3:11", category: "hope" },
  { id: 17, text: "The LORD is close to the brokenhearted and saves those who are crushed in spirit.", ref: "Psalm 34:18", category: "love" },
  { id: 18, text: "God is our refuge and strength, an ever-present help in trouble.", ref: "Psalm 46:1", category: "strength" },
  { id: 19, text: "The beginning of wisdom is this: Get wisdom. Though it cost all you have, get understanding.", ref: "Proverbs 4:7", category: "wisdom" },
  { id: 20, text: "Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.", ref: "Philippians 4:6", category: "peace" },
  { id: 21, text: "When I am afraid, I put my trust in you.", ref: "Psalm 56:3", category: "faith" },
  { id: 22, text: "The name of the LORD is a fortified tower; the righteous run to it and are safe.", ref: "Proverbs 18:10", category: "strength" },
  { id: 23, text: "Above all, love each other deeply, because love covers over a multitude of sins.", ref: "1 Peter 4:8", category: "love" },
  { id: 24, text: "May the God of hope fill you with all joy and peace as you trust in him.", ref: "Romans 15:13", category: "hope" },
];

// ===== STATE =====
let bibleQuotes = JSON.parse(localStorage.getItem("sv_verses") || "null") || [...DEFAULT_BIBLE_QUOTES];
let favorites = JSON.parse(localStorage.getItem("sv_favorites") || "[]");
let reflections = JSON.parse(localStorage.getItem("sv_reflections") || "[]");
let backendOnline = false;
let currentDailyVerse = bibleQuotes[0] || DEFAULT_BIBLE_QUOTES[0];
let currentCategory = "all";
let searchQuery = "";
let reflectionSearchQuery = "";
let editingReflectionId = null;

// ===== DOM REFS =====
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const quotesGrid = $("#quotesGrid");
const favoritesGrid = $("#favoritesGrid");
const reflectionsGrid = $("#reflectionsGrid");
const dailyVerseText = $("#dailyVerseText");
const dailyVerseRef = $("#dailyVerseRef");
const heroVerse = $("#heroVerse");
const searchInput = $("#quoteSearch");
const reflectionSearchInput = $("#reflectionSearch");
const storageStatus = $("#storageStatus");

const shareModal = $("#shareModal");
const sharePreview = $("#sharePreview");
const copyFeedback = $("#copyFeedback");

const reflectModal = $("#reflectModal");
const reflectModalHeading = $("#reflectModalHeading");
const reflectVersePreview = $("#reflectVersePreview");
const reflectForm = $("#reflectForm");
const reflectTitleInput = $("#reflectTitle");
const reflectCategorySelect = $("#reflectCategory");
const reflectContentInput = $("#reflectContent");
const reflectError = $("#reflectError");
const reflectSubmitBtn = $("#reflectSubmitBtn");
const existingVerseNotes = $("#existingVerseNotes");
const existingVerseNotesList = $("#existingVerseNotesList");

const quickReflectForm = $("#quickReflectForm");
const quickVerseSelect = $("#quickVerseSelect");
const quickTitleInput = $("#quickTitle");
const quickCategorySelect = $("#quickCategory");
const quickContentInput = $("#quickContent");
const quickReflectError = $("#quickReflectError");

// ===== HELPERS =====
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(isoOrSql) {
  if (!isoOrSql) return "Just now";
  const normalized = isoOrSql.includes("T") ? isoOrSql : isoOrSql.replace(" ", "T") + "Z";
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoOrSql;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function findVerseByRef(ref) {
  if (!ref) return null;
  const clean = ref.trim().toLowerCase();
  return bibleQuotes.find((q) => q.ref.toLowerCase() === clean) || null;
}

function getReflectionsForVerse(ref) {
  const clean = ref.trim().toLowerCase();
  return reflections.filter((r) => r.title.trim().toLowerCase() === clean);
}

function renderAllViews() {
  populateQuickVerseSelect();
  renderQuotes();
  renderFavorites();
  renderReflections();
}

// ===== INIT =====
document.addEventListener("DOMContentLoaded", async () => {
  loadTheme();
  setDailyVerse();
  renderAllViews();
  setupEventListeners();
  await syncWithBackend();
});

// ===== THEME =====
function loadTheme() {
  const saved = localStorage.getItem("sv_theme");
  if (saved === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    $("#themeToggle").textContent = "Light";
  }
}

function toggleTheme() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "" : "dark");
  $("#themeToggle").textContent = isDark ? "Dark" : "Light";
  localStorage.setItem("sv_theme", isDark ? "light" : "dark");
}

// ===== DAILY VERSE =====
function setDailyVerse() {
  if (bibleQuotes.length === 0) {
    dailyVerseText.textContent = "No verses available yet.";
    dailyVerseRef.textContent = "";
    currentDailyVerse = null;
    return;
  }
  const randomIndex = Math.floor(Math.random() * bibleQuotes.length);
  currentDailyVerse = bibleQuotes[randomIndex];
  dailyVerseText.textContent = `"${currentDailyVerse.text}"`;
  dailyVerseRef.textContent = `— ${currentDailyVerse.ref}`;
}

function swapDailyVerse() {
  heroVerse.classList.add("swapping");
  setTimeout(() => {
    setDailyVerse();
    heroVerse.classList.remove("swapping");
  }, 400);
}

// ===== BACKEND SYNC & STORAGE =====
function updateStorageStatus() {
  if (!storageStatus) return;
  storageStatus.textContent = backendOnline
    ? "Connected to database (http://127.0.0.1:5001)"
    : "Saved locally in this browser (start Flask server on port 5001 to sync with SQLite)";
}

function saveReflectionsLocally() {
  localStorage.setItem("sv_reflections", JSON.stringify(reflections));
}

function saveVersesLocally() {
  localStorage.setItem("sv_verses", JSON.stringify(bibleQuotes));
}

async function syncWithBackend() {
  try {
    const [scriptsRes, versesRes] = await Promise.all([
      fetch(`${API_BASE}/scripts`),
      fetch(`${API_BASE}/verses`),
    ]);

    if (!scriptsRes.ok || !versesRes.ok) throw new Error("Backend request failed");

    const [scriptsData, versesData] = await Promise.all([
      scriptsRes.json(),
      versesRes.json(),
    ]);

    if (Array.isArray(scriptsData)) {
      reflections = scriptsData;
      saveReflectionsLocally();
    }
    if (Array.isArray(versesData) && versesData.length > 0) {
      bibleQuotes = versesData;
      saveVersesLocally();
      if (!currentDailyVerse || !bibleQuotes.some((q) => q.id === currentDailyVerse.id)) {
        setDailyVerse();
      }
    }

    backendOnline = true;
    renderAllViews();
  } catch {
    backendOnline = false;
  }
  updateStorageStatus();
}

// ===== REFLECTIONS CRUD =====
async function createReflection({ title, category, content }) {
  if (backendOnline) {
    try {
      const res = await fetch(`${API_BASE}/scripts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, content }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not save reflection");
      }
      const data = await res.json();
      const created = data.script || {
        id: data.id,
        title,
        category,
        content,
        created_at: new Date().toISOString(),
      };
      reflections.unshift(created);
      saveReflectionsLocally();
      return created;
    } catch (err) {
      if (err instanceof TypeError) {
        backendOnline = false;
        updateStorageStatus();
      } else {
        throw err;
      }
    }
  }

  const localItem = {
    id: Date.now(),
    title,
    category,
    content,
    created_at: new Date().toISOString(),
  };
  reflections.unshift(localItem);
  saveReflectionsLocally();
  return localItem;
}

async function updateReflection(id, { title, category, content }) {
  if (backendOnline) {
    try {
      const res = await fetch(`${API_BASE}/scripts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, content }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not update reflection");
      }
      const data = await res.json();
      const updated = data.script || { id, title, category, content };
      reflections = reflections.map((r) => (r.id === id ? { ...r, ...updated } : r));
      saveReflectionsLocally();
      return updated;
    } catch (err) {
      if (err instanceof TypeError) {
        backendOnline = false;
        updateStorageStatus();
      } else {
        throw err;
      }
    }
  }

  reflections = reflections.map((r) =>
    r.id === id ? { ...r, title, category, content } : r
  );
  saveReflectionsLocally();
  return reflections.find((r) => r.id === id);
}

async function removeReflection(id) {
  if (backendOnline) {
    try {
      const res = await fetch(`${API_BASE}/scripts/${id}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 404) {
        throw new Error("Could not delete reflection");
      }
    } catch (err) {
      if (err instanceof TypeError) {
        backendOnline = false;
        updateStorageStatus();
      }
    }
  }

  reflections = reflections.filter((r) => r.id !== id);
  saveReflectionsLocally();
  renderAllViews();
}

// ===== QUOTE CARD BUILDER =====
function renderQuoteCard(quote, index, isFavTab = false) {
  const isFav = favorites.includes(quote.id);
  const verseNotes = getReflectionsForVerse(quote.ref);
  const latestNote = verseNotes[0];

  return `
    <div class="quote-card" style="animation-delay: ${index * 0.05}s">
      <span class="category-badge">${escapeHtml(quote.category)}</span>
      <p class="quote-text">"${escapeHtml(quote.text)}"</p>
      <span class="quote-ref">— ${escapeHtml(quote.ref)}</span>
      ${
        latestNote
          ? `<div class="quote-note-preview">
               <span class="quote-note-label">Your Understanding (${verseNotes.length})</span>
               ${escapeHtml(latestNote.content.length > 120 ? latestNote.content.slice(0, 120) + "..." : latestNote.content)}
             </div>`
          : ""
      }
      <div class="card-actions">
        <button class="reflect-btn ${verseNotes.length ? "has-notes" : ""}" data-id="${quote.id}" title="Write what you understand">
          ${verseNotes.length ? `Reflect (${verseNotes.length})` : "Reflect"}
        </button>
        <button class="fav-btn ${isFav ? "active" : ""}" data-id="${quote.id}" title="${isFavTab ? "Remove favorite" : "Save"}">
          ${isFav ? "Saved" : "Save"}
        </button>
        <button class="share-btn-trigger" data-id="${quote.id}" title="Share">Share</button>
      </div>
    </div>`;
}

// ===== RENDER QUOTES =====
function renderQuotes() {
  let filtered = bibleQuotes;

  if (currentCategory !== "all") {
    filtered = filtered.filter((q) => q.category.toLowerCase() === currentCategory);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(
      (v) =>
        v.text.toLowerCase().includes(q) ||
        v.ref.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
    );
  }

  if (filtered.length === 0) {
    quotesGrid.innerHTML = `
      <div class="empty-state">
        <p>No quotes found. Try a different search or category.</p>
      </div>`;
    return;
  }

  quotesGrid.innerHTML = filtered.map((quote, i) => renderQuoteCard(quote, i, false)).join("");
}

// ===== RENDER FAVORITES =====
function renderFavorites() {
  const favQuotes = bibleQuotes.filter((q) => favorites.includes(q.id));

  if (favQuotes.length === 0) {
    favoritesGrid.innerHTML = `
      <div class="empty-state" id="emptyFavorites">
        <p>No favorites yet. Click "Save" on any quote to add it here.</p>
      </div>`;
    return;
  }

  favoritesGrid.innerHTML = favQuotes.map((quote, i) => renderQuoteCard(quote, i, true)).join("");
}

// ===== RENDER REFLECTIONS =====
function renderReflections() {
  let filtered = reflections;

  if (reflectionSearchQuery) {
    const q = reflectionSearchQuery.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.content.toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q)
    );
  }

  if (filtered.length === 0) {
    reflectionsGrid.innerHTML = `
      <div class="empty-state">
        <p>${
          reflections.length === 0
            ? "No reflections yet. Click \"Reflect\" on any Bible quote or use the form above to write what you understand."
            : "No reflections match your search."
        }</p>
      </div>`;
    return;
  }

  reflectionsGrid.innerHTML = filtered
    .map((item, i) => {
      const matchedVerse = findVerseByRef(item.title);
      return `
        <article class="reflection-card" style="animation-delay: ${i * 0.04}s">
          <div class="reflection-header">
            <h3 class="reflection-title">${escapeHtml(item.title)}</h3>
            <span class="category-badge">${escapeHtml(item.category || "General")}</span>
          </div>
          ${
            matchedVerse
              ? `<p class="reflection-verse-quote">"${escapeHtml(matchedVerse.text)}"</p>`
              : ""
          }
          <p class="reflection-body">${escapeHtml(item.content)}</p>
          <span class="reflection-meta">Written ${escapeHtml(formatDate(item.created_at))}</span>
          <div class="reflection-actions">
            <button class="edit-reflection-btn" data-reflection-id="${item.id}">Edit</button>
            <button class="delete-reflection-btn" data-reflection-id="${item.id}">Delete</button>
          </div>
        </article>`;
    })
    .join("");
}

function populateQuickVerseSelect() {
  if (!quickVerseSelect) return;
  const options = bibleQuotes
    .map((q) => `<option value="${q.id}">${escapeHtml(q.ref)} — ${escapeHtml(q.category)}</option>`)
    .join("");
  quickVerseSelect.innerHTML = `<option value="">Custom verse or topic...</option>${options}`;
}

// ===== TOGGLE FAVORITE =====
function toggleFavorite(id) {
  if (favorites.includes(id)) {
    favorites = favorites.filter((f) => f !== id);
  } else {
    favorites.push(id);
  }
  localStorage.setItem("sv_favorites", JSON.stringify(favorites));
  renderQuotes();
  renderFavorites();
}

// ===== REFLECT MODAL =====
function openReflectModalForVerse(quote) {
  editingReflectionId = null;
  reflectModalHeading.textContent = "Write Your Understanding";
  reflectSubmitBtn.textContent = "Save Reflection";
  reflectError.classList.add("hidden");

  if (quote) {
    reflectVersePreview.innerHTML = `"${escapeHtml(quote.text)}"<br><strong>— ${escapeHtml(quote.ref)}</strong>`;
    reflectVersePreview.classList.remove("hidden");
    reflectTitleInput.value = quote.ref;
    reflectCategorySelect.value = quote.category || "General";

    const notes = getReflectionsForVerse(quote.ref);
    if (notes.length > 0) {
      existingVerseNotesList.innerHTML = notes
        .map(
          (n) => `
          <div class="existing-note-item">
            ${escapeHtml(n.content)}
            <span class="existing-note-date">${escapeHtml(formatDate(n.created_at))}</span>
          </div>`
        )
        .join("");
      existingVerseNotes.classList.remove("hidden");
    } else {
      existingVerseNotes.classList.add("hidden");
    }
  } else {
    reflectVersePreview.classList.add("hidden");
    reflectTitleInput.value = "";
    reflectCategorySelect.value = "General";
    existingVerseNotes.classList.add("hidden");
  }

  reflectContentInput.value = "";
  reflectModal.classList.remove("hidden");
  reflectContentInput.focus();
}

function openEditReflectionModal(reflectionId) {
  const item = reflections.find((r) => r.id === reflectionId);
  if (!item) return;

  editingReflectionId = item.id;
  reflectModalHeading.textContent = "Edit Your Reflection";
  reflectSubmitBtn.textContent = "Update Reflection";
  reflectError.classList.add("hidden");
  existingVerseNotes.classList.add("hidden");

  const matchedVerse = findVerseByRef(item.title);
  if (matchedVerse) {
    reflectVersePreview.innerHTML = `"${escapeHtml(matchedVerse.text)}"<br><strong>— ${escapeHtml(matchedVerse.ref)}</strong>`;
    reflectVersePreview.classList.remove("hidden");
  } else {
    reflectVersePreview.classList.add("hidden");
  }

  reflectTitleInput.value = item.title;
  reflectCategorySelect.value = item.category || "General";
  reflectContentInput.value = item.content;
  reflectModal.classList.remove("hidden");
  reflectContentInput.focus();
}

function closeReflectModal() {
  reflectModal.classList.add("hidden");
  editingReflectionId = null;
}

// ===== SHARE =====
let shareQuote = null;

function openShareModal(id) {
  const quote = bibleQuotes.find((q) => q.id === id);
  if (!quote) return;
  shareQuote = quote;
  sharePreview.innerHTML = `"${escapeHtml(quote.text)}"<br><strong>— ${escapeHtml(quote.ref)}</strong>`;
  shareModal.classList.remove("hidden");
  copyFeedback.classList.add("hidden");
}

function closeShareModal() {
  shareModal.classList.add("hidden");
  shareQuote = null;
}

function handleShare(type) {
  if (!shareQuote) return;
  const text = `"${shareQuote.text}" — ${shareQuote.ref}`;

  switch (type) {
    case "copy":
      navigator.clipboard.writeText(text).then(() => {
        copyFeedback.classList.remove("hidden");
        setTimeout(() => copyFeedback.classList.add("hidden"), 2000);
      });
      break;
    case "twitter":
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, "_blank");
      break;
    case "whatsapp":
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
      break;
  }
}

// ===== TAB SWITCHING =====
function switchTab(tab) {
  $$(".nav-tab").forEach((t) => t.classList.remove("active"));
  const activeTab = document.querySelector(`[data-tab="${tab}"]`);
  if (activeTab) activeTab.classList.add("active");

  const sections = {
    quotes: "quotesSection",
    reflections: "reflectionsSection",
    favorites: "favoritesSection",
  };

  Object.values(sections).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });

  const target = document.getElementById(sections[tab]);
  if (target) target.classList.remove("hidden");
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
  // Theme toggle
  $("#themeToggle").addEventListener("click", toggleTheme);

  // New verse button
  $("#newVerseBtn").addEventListener("click", swapDailyVerse);

  // Hero reflect button
  $("#heroReflectBtn").addEventListener("click", () => {
    if (currentDailyVerse) openReflectModalForVerse(currentDailyVerse);
  });

  // Tab switching
  $$(".nav-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  // Category filters (quotes)
  $$("#categoryFilters .filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("#categoryFilters .filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentCategory = btn.dataset.category;
      renderQuotes();
    });
  });

  // Search quotes
  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderQuotes();
  });

  $("#searchBtn").addEventListener("click", () => {
    searchQuery = searchInput.value;
    renderQuotes();
  });

  // Search reflections
  reflectionSearchInput.addEventListener("input", (e) => {
    reflectionSearchQuery = e.target.value;
    renderReflections();
  });

  $("#reflectionSearchBtn").addEventListener("click", () => {
    reflectionSearchQuery = reflectionSearchInput.value;
    renderReflections();
  });

  // Quick verse selector in Reflections tab
  quickVerseSelect.addEventListener("change", () => {
    const verse = bibleQuotes.find((q) => q.id === Number(quickVerseSelect.value));
    if (verse) {
      quickTitleInput.value = verse.ref;
      quickCategorySelect.value = verse.category;
    }
  });

  // Quick reflect form submit
  quickReflectForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = quickTitleInput.value.trim();
    const category = quickCategorySelect.value;
    const content = quickContentInput.value.trim();

    if (!title || !content) {
      quickReflectError.textContent = "Please enter both a verse reference/title and what you understood.";
      quickReflectError.classList.remove("hidden");
      return;
    }

    quickReflectError.classList.add("hidden");
    try {
      await createReflection({ title, category, content });
      quickReflectForm.reset();
      renderAllViews();
    } catch (err) {
      quickReflectError.textContent = err.message || "Failed to save reflection.";
      quickReflectError.classList.remove("hidden");
    }
  });

  // Reflect modal form submit
  reflectForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = reflectTitleInput.value.trim();
    const category = reflectCategorySelect.value;
    const content = reflectContentInput.value.trim();

    if (!title || !content) {
      reflectError.textContent = "Please provide a verse reference/title and your reflection.";
      reflectError.classList.remove("hidden");
      return;
    }

    reflectError.classList.add("hidden");
    try {
      if (editingReflectionId !== null) {
        await updateReflection(editingReflectionId, { title, category, content });
      } else {
        await createReflection({ title, category, content });
      }
      closeReflectModal();
      renderAllViews();
    } catch (err) {
      reflectError.textContent = err.message || "Failed to save reflection.";
      reflectError.classList.remove("hidden");
    }
  });

  // Delegate clicks on quote and reflection cards
  document.addEventListener("click", async (e) => {
    const reflectBtn = e.target.closest(".reflect-btn");
    if (reflectBtn) {
      const quote = bibleQuotes.find((q) => q.id === Number(reflectBtn.dataset.id));
      openReflectModalForVerse(quote);
      return;
    }

    const favBtn = e.target.closest(".fav-btn");
    if (favBtn) {
      toggleFavorite(Number(favBtn.dataset.id));
      return;
    }

    const shareBtn = e.target.closest(".share-btn-trigger");
    if (shareBtn) {
      openShareModal(Number(shareBtn.dataset.id));
      return;
    }

    const shareAction = e.target.closest("[data-share]");
    if (shareAction) {
      handleShare(shareAction.dataset.share);
      return;
    }

    const editReflectionBtn = e.target.closest(".edit-reflection-btn");
    if (editReflectionBtn) {
      openEditReflectionModal(Number(editReflectionBtn.dataset.reflectionId));
      return;
    }

    const deleteReflectionBtn = e.target.closest(".delete-reflection-btn");
    if (deleteReflectionBtn) {
      await removeReflection(Number(deleteReflectionBtn.dataset.reflectionId));
      return;
    }
  });

  // Share modal close
  $("#modalClose").addEventListener("click", closeShareModal);
  shareModal.addEventListener("click", (e) => {
    if (e.target === shareModal) closeShareModal();
  });

  // Reflect modal close
  $("#reflectModalClose").addEventListener("click", closeReflectModal);
  $("#reflectCancelBtn").addEventListener("click", closeReflectModal);
  reflectModal.addEventListener("click", (e) => {
    if (e.target === reflectModal) closeReflectModal();
  });

  // ESC to close modals
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeShareModal();
      closeReflectModal();
    }
  });
}
