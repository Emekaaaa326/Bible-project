// ============================================================
// Linda's Script — Separate Admin Login & Verse Manager
// ============================================================

const API_BASE = "http://127.0.0.1:5001";
const TOKEN_KEY = "sv_admin_token";

let adminToken = sessionStorage.getItem(TOKEN_KEY) || "";
let verses = [];
let adminSearchQuery = "";
let editingVerseId = null;

const $ = (sel) => document.querySelector(sel);

const loginSection = $("#loginSection");
const dashboardSection = $("#dashboardSection");
const adminLogoutBtn = $("#adminLogoutBtn");
const adminUserDisplay = $("#adminUserDisplay");

const adminLoginForm = $("#adminLoginForm");
const loginUsernameInput = $("#loginUsername");
const loginPasswordInput = $("#loginPassword");
const loginError = $("#loginError");
const loginSubmitBtn = $("#loginSubmitBtn");

const adminVerseForm = $("#adminVerseForm");
const adminFormHeading = $("#adminFormHeading");
const adminVerseRefInput = $("#adminVerseRef");
const adminVerseCategorySelect = $("#adminVerseCategory");
const adminVerseTextInput = $("#adminVerseText");
const adminVerseError = $("#adminVerseError");
const adminVerseSuccess = $("#adminVerseSuccess");
const adminCancelEditBtn = $("#adminCancelEditBtn");
const adminSubmitBtn = $("#adminSubmitBtn");

const adminFileInput = $("#adminFileInput");
const adminUploadFileBtn = $("#adminUploadFileBtn");
const adminVerseSearchInput = $("#adminVerseSearch");
const adminVerseCount = $("#adminVerseCount");
const adminVersesList = $("#adminVersesList");

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ===== THEME =====
function loadTheme() {
  if (localStorage.getItem("sv_theme") === "dark") {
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

// ===== AUTH HELPERS =====
function showLoginView() {
  loginSection.classList.remove("hidden");
  dashboardSection.classList.add("hidden");
  adminLogoutBtn.classList.add("hidden");
}

function showDashboardView(username) {
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  adminLogoutBtn.classList.remove("hidden");
  adminUserDisplay.textContent = username || "admin";
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminToken}`,
  };
}

async function verifyExistingSession() {
  if (!adminToken) {
    showLoginView();
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/admin/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) throw new Error("Session invalid");
    const data = await res.json();
    showDashboardView(data.username);
    await loadVerses();
  } catch {
    adminToken = "";
    sessionStorage.removeItem(TOKEN_KEY);
    showLoginView();
  }
}

async function handleLogin(e) {
  e.preventDefault();
  loginError.classList.add("hidden");

  const username = loginUsernameInput.value.trim();
  const password = loginPasswordInput.value;

  if (!username || !password) {
    loginError.textContent = "Please enter both username and password.";
    loginError.classList.remove("hidden");
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Signing in...";

  try {
    const res = await fetch(`${API_BASE}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Sign in failed.");
    }

    adminToken = data.token;
    sessionStorage.setItem(TOKEN_KEY, adminToken);
    adminLoginForm.reset();
    showDashboardView(data.username);
    await loadVerses();
  } catch (err) {
    if (err instanceof TypeError) {
      loginError.textContent = "Cannot reach backend server at http://127.0.0.1:5001.";
    } else {
      loginError.textContent = err.message || "Invalid credentials.";
    }
    loginError.classList.remove("hidden");
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = "Sign In";
  }
}

async function handleLogout() {
  if (adminToken) {
    try {
      await fetch(`${API_BASE}/admin/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
    } catch {
      // Ignore network errors on logout
    }
  }
  adminToken = "";
  sessionStorage.removeItem(TOKEN_KEY);
  resetAdminForm();
  showLoginView();
}

// ===== VERSES CRUD =====
async function loadVerses() {
  const res = await fetch(`${API_BASE}/verses`);
  if (!res.ok) throw new Error("Failed to load verses");
  verses = await res.json();
  renderAdminVerses();
}

function showAdminMessage(type, msg) {
  adminVerseError.classList.add("hidden");
  adminVerseSuccess.classList.add("hidden");
  if (type === "error") {
    adminVerseError.textContent = msg;
    adminVerseError.classList.remove("hidden");
  } else {
    adminVerseSuccess.textContent = msg;
    adminVerseSuccess.classList.remove("hidden");
  }
}

function resetAdminForm() {
  editingVerseId = null;
  adminFormHeading.textContent = "Upload New Bible Verse";
  adminSubmitBtn.textContent = "Upload Verse";
  adminCancelEditBtn.classList.add("hidden");
  adminVerseForm.reset();
}

function startEditingVerse(verseId) {
  const verse = verses.find((v) => v.id === verseId);
  if (!verse) return;

  editingVerseId = verse.id;
  adminFormHeading.textContent = `Edit Verse: ${verse.ref}`;
  adminSubmitBtn.textContent = "Update Verse";
  adminCancelEditBtn.classList.remove("hidden");
  adminVerseRefInput.value = verse.ref;
  adminVerseCategorySelect.value = verse.category.toLowerCase();
  adminVerseTextInput.value = verse.text;
  adminVerseError.classList.add("hidden");
  adminVerseSuccess.classList.add("hidden");
  adminVerseRefInput.focus();
  adminVerseForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function handleUnauthorizedIfNeeded(res) {
  if (res.status === 401) {
    adminToken = "";
    sessionStorage.removeItem(TOKEN_KEY);
    showLoginView();
    loginError.textContent = "Your session expired. Please sign in again.";
    loginError.classList.remove("hidden");
    return true;
  }
  return false;
}

async function handleVerseSubmit(e) {
  e.preventDefault();
  const ref = adminVerseRefInput.value.trim();
  const category = adminVerseCategorySelect.value;
  const text = adminVerseTextInput.value.trim();

  if (!ref || !text) {
    showAdminMessage("error", "Please enter both the verse reference and verse text.");
    return;
  }

  try {
    if (editingVerseId !== null) {
      const res = await fetch(`${API_BASE}/verses/${editingVerseId}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ ref, category, text }),
      });
      if (handleUnauthorizedIfNeeded(res)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not update verse.");
      resetAdminForm();
      await loadVerses();
      showAdminMessage("success", `Updated "${ref}" successfully.`);
    } else {
      const res = await fetch(`${API_BASE}/verses`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ ref, category, text }),
      });
      if (handleUnauthorizedIfNeeded(res)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not upload verse.");
      resetAdminForm();
      await loadVerses();
      showAdminMessage("success", `Uploaded "${ref}" successfully.`);
    }
  } catch (err) {
    showAdminMessage("error", err.message || "Error saving verse.");
  }
}

function parseUploadedFileContent(filename, rawText) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".json")) {
    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed) ? parsed : parsed.verses;
    if (!Array.isArray(list)) {
      throw new Error("JSON file must contain an array of verses.");
    }
    return list
      .map((item) => ({
        ref: String(item.ref || "").trim(),
        category: String(item.category || "faith").trim().toLowerCase() || "faith",
        text: String(item.text || "").trim(),
      }))
      .filter((item) => item.ref && item.text);
  }

  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      if (parts.length >= 3) {
        return {
          ref: parts[0],
          category: parts[1].toLowerCase() || "faith",
          text: parts.slice(2).join(" | "),
        };
      }
      if (parts.length === 2) {
        return { ref: parts[0], category: "faith", text: parts[1] };
      }
      return null;
    })
    .filter((item) => item && item.ref && item.text);
}

async function handleBulkImport() {
  const file = adminFileInput.files[0];
  if (!file) {
    showAdminMessage("error", "Choose a .json or .txt file first.");
    return;
  }

  try {
    const rawText = await file.text();
    const parsedVerses = parseUploadedFileContent(file.name, rawText);
    if (parsedVerses.length === 0) {
      showAdminMessage("error", "No valid verses found in the uploaded file.");
      return;
    }

    const res = await fetch(`${API_BASE}/verses/bulk`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ verses: parsedVerses }),
    });
    if (handleUnauthorizedIfNeeded(res)) return;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not import verses.");

    adminFileInput.value = "";
    await loadVerses();
    showAdminMessage("success", `Imported ${data.verses.length} Bible verse(s) from ${file.name}.`);
  } catch (err) {
    showAdminMessage("error", err.message || "Failed to import file.");
  }
}

async function handleDeleteVerse(verseId) {
  try {
    const res = await fetch(`${API_BASE}/verses/${verseId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (handleUnauthorizedIfNeeded(res)) return;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not delete verse.");

    if (editingVerseId === verseId) resetAdminForm();
    await loadVerses();
    showAdminMessage("success", "Verse deleted.");
  } catch (err) {
    showAdminMessage("error", err.message || "Could not delete verse.");
  }
}

function renderAdminVerses() {
  adminVerseCount.textContent = String(verses.length);

  let filtered = verses;
  if (adminSearchQuery) {
    const q = adminSearchQuery.toLowerCase();
    filtered = filtered.filter(
      (v) =>
        v.ref.toLowerCase().includes(q) ||
        v.text.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
    );
  }

  if (filtered.length === 0) {
    adminVersesList.innerHTML = `
      <div class="empty-state">
        <p>No Bible verses match your filter.</p>
      </div>`;
    return;
  }

  adminVersesList.innerHTML = filtered
    .map(
      (verse) => `
      <div class="admin-verse-item">
        <div class="admin-verse-info">
          <div class="admin-verse-top">
            <strong>${escapeHtml(verse.ref)}</strong>
            <span class="category-badge">${escapeHtml(verse.category)}</span>
          </div>
          <p>"${escapeHtml(verse.text)}"</p>
        </div>
        <div class="admin-verse-actions">
          <button class="edit-verse-btn" data-verse-id="${verse.id}">Edit</button>
          <button class="delete-verse-btn" data-verse-id="${verse.id}">Delete</button>
        </div>
      </div>`
    )
    .join("");
}

// ===== INIT & LISTENERS =====
document.addEventListener("DOMContentLoaded", () => {
  loadTheme();
  $("#themeToggle").addEventListener("click", toggleTheme);
  adminLoginForm.addEventListener("submit", handleLogin);
  adminLogoutBtn.addEventListener("click", handleLogout);
  adminVerseForm.addEventListener("submit", handleVerseSubmit);
  adminCancelEditBtn.addEventListener("click", () => {
    resetAdminForm();
    adminVerseError.classList.add("hidden");
    adminVerseSuccess.classList.add("hidden");
  });
  adminUploadFileBtn.addEventListener("click", handleBulkImport);
  adminVerseSearchInput.addEventListener("input", (e) => {
    adminSearchQuery = e.target.value;
    renderAdminVerses();
  });

  adminVersesList.addEventListener("click", (e) => {
    const editBtn = e.target.closest(".edit-verse-btn");
    if (editBtn) {
      startEditingVerse(Number(editBtn.dataset.verseId));
      return;
    }
    const deleteBtn = e.target.closest(".delete-verse-btn");
    if (deleteBtn) {
      handleDeleteVerse(Number(deleteBtn.dataset.verseId));
    }
  });

  verifyExistingSession();
});
