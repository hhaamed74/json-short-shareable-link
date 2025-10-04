/* =========== Utilities =========== */
const qs = (s) => document.querySelector(s);
const qsa = (s) => Array.from(document.querySelectorAll(s));

/* Elements */
const input = qs("#inputJson");
const genBtn = qs("#gen");
const genInlineBtn = qs("#genInline");
const out = qs("#out");
const copyBtn = qs("#copyBtn");
const openBtn = qs("#openBtn");
const previewShareBtn = qs("#shareBtn");
const viewer = qs("#viewer");
const historyEl = qs("#history");
const fileInput = qs("#fileInput");
const clearBtn = qs("#clear");
const themeToggle = qs("#themeToggle");
const customIdInput = qs("#customId");
const useCustomBtn = qs("#useCustom");

const whatsappBtn = qs("#whatsapp");
const twitterBtn = qs("#twitter");
const linkedinBtn = qs("#linkedin");
const downloadBtn = qs("#downloadBtn");

const COLLAPSE_BTN = qs("#collapseAll");
const EXPAND_BTN = qs("#expandAll");

/* Keys */
const STORAGE_PREFIX = "json-"; // saved JSON per id
const HISTORY_KEY = "json_links_history";
const THEME_KEY = "json_theme";

/* =========== Helpers =========== */
function makeId(len = 6) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (let i = 0; i < len; i++)
    id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}
function safeHTML(s) {
  return s.replace(
    /[&<>]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])
  );
}
function syntaxHighlight(json) {
  // json is a string (pretty JSON)
  // wrap keys/strings/numbers/booleans/null
  let html = safeHTML(json)
    .replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(?=\s*:))/g,
      '<span class="json-key">$1</span>'
    ) // keys
    .replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")/g,
      '<span class="json-string">$1</span>'
    ) // strings
    .replace(
      /\b(-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)\b/g,
      '<span class="json-number">$1</span>'
    ) // numbers
    .replace(/\b(true|false)\b/g, '<span class="json-boolean">$1</span>') // booleans
    .replace(/\b(null)\b/g, '<span class="json-null">$1</span>'); // null
  return '<pre class="json-pre">' + html + "</pre>";
}
function nowIso() {
  return new Date().toISOString();
}
function showOut(url) {
  out.innerHTML = `<a href="${url}" target="_blank" rel="noopener">${url}</a>`;
  out.dataset.url = url;
}

/* =========== Core: Save & Create Short Link =========== */
function saveJsonWithId(id, jsonStr) {
  localStorage.setItem(STORAGE_PREFIX + id, jsonStr);
  addToHistory({ id, createdAt: nowIso() });
}

function createShortLinkForJson(jsonStr, customId = null) {
  // Validate JSON
  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    alert("Invalid JSON: " + e.message);
    return null;
  }

  // choose id
  let id = customId ? String(customId).toLowerCase().trim() : makeId();
  if (customId) {
    // validate custom id: a-z0-9, 4-12 chars
    if (!/^[a-z0-9]{4,12}$/.test(id)) {
      alert(
        "Custom id must be 4–12 characters, lowercase letters and numbers only."
      );
      return null;
    }
    // check collision
    if (localStorage.getItem(STORAGE_PREFIX + id)) {
      if (!confirm("ID already exists. Overwrite?")) return null;
    }
  } else {
    // if collision rare, re-generate
    let attempt = 0;
    while (localStorage.getItem(STORAGE_PREFIX + id) && attempt < 8) {
      id = makeId();
      attempt++;
    }
    if (localStorage.getItem(STORAGE_PREFIX + id)) {
      alert("Unable to generate unique id — try again.");
      return null;
    }
  }

  const compact = JSON.stringify(parsed);
  saveJsonWithId(id, compact);

  const url =
    location.origin + location.pathname + "?id=" + encodeURIComponent(id);
  showOut(url);
  updateHistoryUI();
  return { id, url, parsed };
}

/* =========== History =========== */
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}
function setHistory(arr) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(arr));
}
function addToHistory(item) {
  const arr = getHistory();
  arr.unshift(item);
  // keep last 50
  if (arr.length > 50) arr.length = 50;
  setHistory(arr);
}
function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}
function updateHistoryUI() {
  const arr = getHistory();
  if (!arr.length) {
    historyEl.innerHTML = '<div class="muted">No history yet.</div>';
    return;
  }
  historyEl.innerHTML = "";
  arr.forEach((row) => {
    const el = document.createElement("div");
    el.className = "hist-item";
    const idSpan = document.createElement("div");
    idSpan.className = "id";
    idSpan.textContent = row.id;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.innerHTML = `Created: ${new Date(row.createdAt).toLocaleString()}`;
    const openBtn = document.createElement("button");
    openBtn.className = "ghost";
    openBtn.textContent = "Open";
    openBtn.onclick = () => {
      const url =
        location.origin +
        location.pathname +
        "?id=" +
        encodeURIComponent(row.id);
      window.open(url, "_blank");
    };
    const loadBtn = document.createElement("button");
    loadBtn.className = "ghost";
    loadBtn.textContent = "Load";
    loadBtn.onclick = () => {
      const data = localStorage.getItem(STORAGE_PREFIX + row.id);
      if (!data) {
        alert("No data found for this id.");
        return;
      }
      renderJSONInViewer(JSON.parse(data));
      showOut(
        location.origin +
          location.pathname +
          "?id=" +
          encodeURIComponent(row.id)
      );
    };
    const delBtn = document.createElement("button");
    delBtn.className = "ghost";
    delBtn.textContent = "Delete";
    delBtn.onclick = () => {
      if (!confirm("Delete this item from localStorage and history?")) return;
      localStorage.removeItem(STORAGE_PREFIX + row.id);
      const newArr = getHistory().filter((x) => x.id !== row.id);
      setHistory(newArr);
      updateHistoryUI();
    };
    const right = document.createElement("div");
    right.style.display = "flex";
    right.style.gap = "6px";
    right.appendChild(loadBtn);
    right.appendChild(openBtn);
    right.appendChild(delBtn);

    el.appendChild(idSpan);
    el.appendChild(meta);
    el.appendChild(right);
    historyEl.appendChild(el);
  });
}

/* =========== Viewer =========== */
function renderJSONInViewer(obj) {
  try {
    const pretty = JSON.stringify(obj, null, 2);
    viewer.innerHTML = syntaxHighlight(pretty);
    // make download available
    downloadBtn.disabled = false;
    downloadBtn.onclick = () => {
      const blob = new Blob([pretty], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "data.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
  } catch (e) {
    viewer.textContent = "Error showing JSON: " + e.message;
  }
}

/* Basic expand/collapse: because we used simple pre HTML, we'll just toggle collapse by hiding values */
function collapseAll() {
  // rudimentary: replace quoted strings with shortened version? Simpler: add CSS to reduce scroll—skip complex collapse
  viewer.style.whiteSpace = "nowrap";
}
function expandAll() {
  viewer.style.whiteSpace = "pre-wrap";
}

/* =========== Events =========== */
// Generate
genBtn.addEventListener("click", () => {
  const custom = customIdInput.value ? customIdInput.value.trim() : null;
  const res = createShortLinkForJson(input.value, custom);
  if (res) {
    renderJSONInViewer(res.parsed);
  }
});
// Generate & view (doesn't change storage id)
genInlineBtn.addEventListener("click", () => {
  try {
    const parsed = JSON.parse(input.value);
    renderJSONInViewer(parsed);
    // create temporary short id but do not store unless user wants
    const id = makeId();
    const url = location.origin + location.pathname + "?id=" + id;
    showOut(url + "  (preview, not saved)");
  } catch (e) {
    alert("Invalid JSON: " + e.message);
  }
});

// keyboard shortcut ctrl/cmd + enter
input.addEventListener("keydown", (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
    genBtn.click();
  }
});

// copy link
copyBtn.addEventListener("click", async () => {
  const url = out.dataset.url;
  if (!url) {
    alert("No link to copy — generate one first.");
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    copyBtn.textContent = "Copied!";
    setTimeout(() => (copyBtn.textContent = "Copy Link"), 1300);
  } catch {
    alert("Unable to copy. Select the link and copy manually.");
  }
});

// open link
openBtn.addEventListener("click", () => {
  const url = out.dataset.url;
  if (!url) {
    alert("No link to open — generate one first.");
    return;
  }
  window.open(url, "_blank");
});

// share (Web Share API fallback)
previewShareBtn.addEventListener("click", async () => {
  const url = out.dataset.url;
  if (!url) {
    alert("No link to share — generate one first.");
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({
        title: "JSON Link",
        text: "Open this JSON",
        url,
      });
    } catch (e) {
      /* user cancelled */
    }
  } else {
    // fallback: open twitter share
    const tw = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      "JSON link"
    )}&url=${encodeURIComponent(url)}`;
    window.open(tw, "_blank");
  }
});

// file upload
fileInput.addEventListener("change", (ev) => {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      // try parse, then put into textarea
      const txt = e.target.result;
      JSON.parse(txt); // validate
      input.value = txt;
      alert("File loaded into editor. Press Generate to create short link.");
    } catch (err) {
      alert("Invalid JSON file: " + err.message);
    }
  };
  reader.readAsText(file, "utf-8");
});

// clear input
clearBtn.addEventListener("click", () => {
  if (!confirm("Clear editor?")) return;
  input.value = "";
  viewer.textContent = "Open or generate a link to see JSON here.";
  out.textContent = "No link generated yet.";
  delete out.dataset.url;
});

// custom id use
useCustomBtn.addEventListener("click", () => {
  const v = customIdInput.value.trim();
  if (!v) return alert("Enter a custom id first.");
  if (!/^[a-z0-9]{4,12}$/.test(v))
    return alert("ID must be 4–12 chars, lowercase letters and numbers.");
  customIdInput.value = v;
  alert("Custom id set. Now click Generate Short Link to use it.");
});

// quick share buttons
function getCurrentUrl() {
  return out.dataset.url || location.origin + location.pathname;
}
whatsappBtn.addEventListener("click", () => {
  const u = getCurrentUrl();
  window.open("https://wa.me/?text=" + encodeURIComponent(u), "_blank");
});
twitterBtn.addEventListener("click", () => {
  const u = getCurrentUrl();
  window.open(
    "https://twitter.com/intent/tweet?url=" + encodeURIComponent(u),
    "_blank"
  );
});
linkedinBtn.addEventListener("click", () => {
  const u = getCurrentUrl();
  window.open(
    "https://www.linkedin.com/sharing/share-offsite/?url=" +
      encodeURIComponent(u),
    "_blank"
  );
});

// download current viewer JSON (if any)
downloadBtn.addEventListener &&
  downloadBtn.addEventListener("click", () => {
    /* replaced when viewer has JSON */
  });

// collapse/expand
COLLAPSE_BTN.addEventListener("click", collapseAll);
EXPAND_BTN.addEventListener("click", expandAll);

/* =========== Theme (persist) =========== */
function applyTheme(theme) {
  if (theme === "dark") document.body.classList.add("dark");
  else document.body.classList.remove("dark");
  themeToggle.textContent = document.body.classList.contains("dark")
    ? "☀️"
    : "🌙";
  localStorage.setItem(THEME_KEY, theme || "light");
}
themeToggle.addEventListener("click", () => {
  const current = document.body.classList.contains("dark") ? "dark" : "light";
  applyTheme(current === "dark" ? "light" : "dark");
});
// load saved theme
applyTheme(
  localStorage.getItem(THEME_KEY) ||
    (window.matchMedia &&
    window.matchMedia("(prefers-color-scheme:dark)").matches
      ? "dark"
      : "light")
);

/* =========== On load: handle ?id=xxx param =========== */
function handleParamsOnLoad() {
  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  if (!id) return;
  const key = STORAGE_PREFIX + id;
  const data = localStorage.getItem(key);
  if (!data) {
    out.textContent = `No data found for ID "${id}". (This id is stored only in browser localStorage.)`;
    return;
  }
  try {
    const parsed = JSON.parse(data);
    renderJSONInViewer(parsed);
    showOut(
      location.origin + location.pathname + "?id=" + encodeURIComponent(id)
    );
  } catch (e) {
    out.textContent = "Failed to parse stored data: " + e.message;
  }
}

/* =========== Init =========== */
(function init() {
  updateHistoryUI();
  // wire file upload label to file input
  qs("label.upload").addEventListener("click", () => fileInput.click());
  // when page loads, check for id param
  handleParamsOnLoad();
})();
