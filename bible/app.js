/* Good Fruit Bible: reader, listening (text-to-speech), highlights, bookmarks, notes, search.
   Everything is kept on this device (localStorage + IndexedDB). */
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const escHTML = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = html => html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const ICON = {
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  bookmark: '<svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>',
  listen: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" class="chev"><path d="m9 18 6-6-6-6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  head: '<svg viewBox="0 0 24 24"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M12 21V9M7 14l5-5 5 5M4 3h16"/></svg>',
  swap: '<svg viewBox="0 0 24 24"><path d="M17 3l4 4-4 4M21 7H9M7 21l-4-4 4-4M3 17h12"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg>',
};

/* ---------------- storage ---------------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem("gfv." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("gfv." + k, JSON.stringify(v)); } catch (e) { if (!LS.warned) { LS.warned = true; toast("Couldn't save. Storage may be full or blocked."); } } },
};
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("gfv-bible", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }

const DEF = { theme: "system", fs: 20, lh: 1.75, font: "serif", vn: true, lines: false, divine: "bold",
  rate: 1, voice: "", announce: true, readNums: false, autoNext: true, wake: true };
const S = Object.assign({}, DEF, LS.get("settings", {}));
const saveS = () => LS.set("settings", S);
let HL = LS.get("hl", {});         // "Book|c|v" → {c:color, t:time}
let BM = LS.get("bm", {});         // "Book|c|v" → time
let NT = LS.get("notes", {});      // "Book|c|v" → {text, ref, t}
let HIST = LS.get("history", []);  // [{b:name, c, t}]
let READ = LS.get("read", {});     // "Book|c" → time
let DAYS = LS.get("days", {});     // "yyyy-mm-dd" → 1
let POS = LS.get("pos", { b: 0, c: 0 });

/* ---------------- data ---------------- */
let BIBLE = null, IMG = new Map(), BOOKIX = {};
const COLORS = ["yellow", "green", "blue", "pink", "orange"];
const key = (b, c, v) => `${BIBLE.books[b].n}|${c}|${v}`;
function parseKey(k) { const [n, c, v] = k.split("|"); const b = BOOKIX[n]; return b == null ? null : { b, c: +c, v: +v }; }
const ref = (b, c, v) => `${BIBLE.books[b].n} ${c + 1}${v ? ":" + v : ""}`;
const verseText = (b, c, v) => (BIBLE.books[b].c[c] || [])[v - 1] || "";
function shortName(title) { const t = (title || "").split(":")[0].trim().split(/\s+/); return t.length > 1 ? t.map(w => w[0]).join("").toUpperCase() : (t[0] || "Bible"); }
function nextCh(b, c) { const bk = BIBLE.books; if (c + 1 < bk[b].c.length) return [b, c + 1]; if (b + 1 < bk.length) return [b + 1, 0]; return null; }
function prevCh(b, c) { const bk = BIBLE.books; if (c > 0) return [b, c - 1]; if (b > 0) return [b - 1, bk[b - 1].c.length - 1]; return null; }
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

/* ---------------- ui helpers ---------------- */
function toast(msg) { const t = h(`<div class="toast" role="status">${escHTML(msg)}</div>`); document.body.append(t); setTimeout(() => t.remove(), 2200); }
const layers = [];
function openLayer(node, onClose) { layers.push({ node, onClose }); $("#layer").append(node); history.pushState({ layer: layers.length }, ""); return node; }
function closeLayer() { if (layers.length) history.back(); }
window.addEventListener("popstate", () => { const l = layers.pop(); if (l) { l.node.remove(); l.onClose && l.onClose(); } });
function sheet(title, inner, onClose) {
  const node = h(`<div><div class="scrim"></div><div class="sheet" role="dialog" aria-label="${escHTML(title)}"><div class="grab"></div>${title ? `<h2>${escHTML(title)}</h2>` : ""}</div></div>`);
  $(".sheet", node).append(inner);
  $(".scrim", node).onclick = closeLayer;
  return openLayer(node, onClose);
}
function fullPage(title, inner, onClose) {
  const node = h(`<div class="full" role="dialog" aria-label="${escHTML(title)}"><div class="bar"><button class="icon-btn" aria-label="Back">${ICON.back}</button><h2>${escHTML(title)}</h2><span style="width:44px"></span></div><div class="inner"></div></div>`);
  $(".inner", node).append(inner);
  $(".bar button", node).onclick = closeLayer;
  return openLayer(node, onClose);
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); }
  toast("Copied");
}
async function shareText(t) {
  if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === "AbortError") return; } }
  copyText(t);
}
function download(name, text) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------------- settings ---------------- */
function applySettings() {
  const r = document.documentElement;
  r.dataset.theme = S.theme; r.dataset.font = S.font; r.dataset.vn = S.vn ? "on" : "off";
  r.dataset.lines = S.lines ? "on" : "off"; r.dataset.divine = S.divine;
  r.style.setProperty("--fs", S.fs + "px"); r.style.setProperty("--lh", S.lh);
  const dark = S.theme === "dark" || (S.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  for (const m of $$('meta[name="theme-color"]')) m.setAttribute("content", dark ? "#15120e" : S.theme === "sepia" ? "#f1e4c9" : "#f7f1e6");
}
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applySettings);

function displaySheet() {
  const box = h(`<div>
    <div class="set-row"><label>Text size</label><div class="sizes"><button data-d="-1" aria-label="Smaller text">A−</button><span id="fsv" style="min-width:34px;text-align:center">${S.fs}</span><button data-d="1" aria-label="Larger text" style="font-size:1.2rem">A+</button></div></div>
    <div class="set-row"><label>Theme</label><div class="themes">
      <button data-t="light" style="background:#fffcf6;color:#2b2520">Aa</button><button data-t="sepia" style="background:#f1e4c9;color:#3b2e1f">Aa</button>
      <button data-t="dark" style="background:#1f1b16;color:#ece3d3">Aa</button><button data-t="system" style="background:linear-gradient(135deg,#fffcf6 50%,#1f1b16 50%);color:#8a6e3d" aria-label="Match phone">◐</button></div></div>
    <div class="set-row"><label>Font</label><div class="seg" style="margin:0;width:170px"><button data-f="serif" style="font-family:var(--serif)">Serif</button><button data-f="sans">Sans</button></div></div>
    <div class="set-row"><label>Line spacing</label><div class="seg" style="margin:0;width:170px"><button data-l="1.5">Tight</button><button data-l="1.75">Normal</button><button data-l="2.1">Wide</button></div></div>
    <div class="set-row"><label for="s-vn">Verse numbers</label><input type="checkbox" class="switch" id="s-vn"></div>
    <div class="set-row"><label for="s-ln">Each verse on its own line</label><input type="checkbox" class="switch" id="s-ln"></div>
    <div class="set-row"><label>God's words</label><div class="seg" style="margin:0;width:200px"><button data-g="bold">Bold</button><button data-g="red">Red</button><button data-g="off">Plain</button></div></div>
  </div>`);
  const sync = () => {
    $("#fsv", box).textContent = S.fs;
    $$("[data-t]", box).forEach(b => b.classList.toggle("on", b.dataset.t === S.theme));
    $$("[data-f]", box).forEach(b => b.setAttribute("aria-pressed", b.dataset.f === S.font));
    $$("[data-l]", box).forEach(b => b.setAttribute("aria-pressed", +b.dataset.l === +S.lh));
    $$("[data-g]", box).forEach(b => b.setAttribute("aria-pressed", b.dataset.g === S.divine));
    $("#s-vn", box).checked = S.vn; $("#s-ln", box).checked = S.lines;
  };
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.d) S.fs = Math.min(36, Math.max(14, S.fs + 2 * b.dataset.d));
    if (b.dataset.t) S.theme = b.dataset.t;
    if (b.dataset.f) S.font = b.dataset.f;
    if (b.dataset.l) S.lh = +b.dataset.l;
    if (b.dataset.g) S.divine = b.dataset.g;
    saveS(); applySettings(); sync();
  });
  $("#s-vn", box).onchange = e => { S.vn = e.target.checked; saveS(); applySettings(); };
  $("#s-ln", box).onchange = e => { S.lines = e.target.checked; saveS(); applySettings(); };
  sync();
  sheet("Display", box);
}

/* ---------------- tabs ---------------- */
let TAB = "read";
function showTab(t) {
  TAB = t;
  for (const v of $$(".view")) v.hidden = v.id !== "view-" + t;
  for (const b of $$("#tabs button")) b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  $("#prevBtn").hidden = $("#nextBtn").hidden = t !== "read";
  if (t === "home") renderHome();
  if (t === "saved") renderSaved();
  if (t === "more") renderMore();
  if (t === "search") setTimeout(() => $("#q").focus({ preventScroll: true }), 50);
  if (t !== "read") clearSel();
  LS.set("tab", t);
}
$("#tabs").onclick = e => { const b = e.target.closest("button"); if (b) showTab(b.dataset.tab); };

/* ---------------- reader ---------------- */
const view = $("#view-read"), chapEl = $("#chapter");
function renderChapter(dir) {
  const { b, c } = POS, bk = BIBLE.books[b], verses = bk.c[c];
  let html = `<div class="bk">${escHTML(bk.n)}</div><div class="cn">${c + 1}</div><p>`;
  verses.forEach((t, i) => {
    const v = i + 1, k = `${bk.n}|${c}|${v}`;
    const cls = HL[k] ? " hl-" + HL[k].c : "";
    const marks = (BM[k] ? `<span class="mk" aria-label="Bookmarked">${ICON.bookmark}</span>` : "") + (NT[k] ? `<span class="mk" aria-label="Has a note">${ICON.note}</span>` : "");
    html += `<span class="v${cls}" data-v="${v}"><sup>${v}</sup>${t}${marks}</span> `;
  });
  html += `</p>`;
  const nx = nextCh(b, c);
  html += `<div class="chap-end">${nx ? `<button class="btn primary" data-go="next">Next: ${escHTML(ref(nx[0], nx[1]))} ${ICON.chev.replace('class="chev"', "")}</button>` : `<p class="muted">The end of ${escHTML(BIBLE.title)}.</p>`}</div>`;
  chapEl.innerHTML = html;
  chapEl.classList.remove("slide-l", "slide-r");
  if (dir) { void chapEl.offsetWidth; chapEl.classList.add(dir > 0 ? "slide-l" : "slide-r"); }
  $("#refLabel").textContent = ref(b, c);
  document.title = ref(b, c) + " · Good Fruit Bible";
  $("#prevBtn").disabled = !prevCh(b, c);
  $("#nextBtn").disabled = !nx;
  if (A.on && A.b === b && A.c === c) markNow();
}
function openChapter(b, c, opt = {}) {
  const changed = POS.b !== b || POS.c !== c;
  POS = { b, c }; LS.set("pos", POS);
  clearSel();
  renderChapter(opt.dir);
  if (opt.v) {
    const el = chapEl.querySelector(`[data-v="${opt.v}"]`);
    if (el) requestAnimationFrame(() => { view.scrollTop = el.offsetTop - 90; if (opt.flash) { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1700); } });
  } else if (changed || opt.top) view.scrollTop = 0;
  if (changed || !HIST.length) {
    const n = BIBLE.books[b].n;
    HIST = HIST.filter(x => !(x.b === n && x.c === c)); HIST.unshift({ b: n, c, t: Date.now() }); HIST = HIST.slice(0, 100);
    LS.set("history", HIST);
    DAYS[today()] = 1; LS.set("days", DAYS);
  }
  if (TAB !== "read") showTab("read");
  // Changing chapters while listening moves the audio along with you.
  if (changed && A.on && !opt.fromAudio) { if (A.playing) audioStart(b, c, opt.v || 1); else { A.b = b; A.c = c; A.v = (opt.v || 1) - 1; updatePlayer(); } }
}
function go(delta) {
  const t = delta > 0 ? nextCh(POS.b, POS.c) : prevCh(POS.b, POS.c);
  if (t) { if (delta > 0) markRead(POS.b, POS.c); openChapter(t[0], t[1], { dir: delta, top: true }); }
}
function markRead(b, c) { READ[`${BIBLE.books[b].n}|${c}`] = Date.now(); LS.set("read", READ); }
$("#prevBtn").onclick = () => go(-1);
$("#nextBtn").onclick = () => go(1);
chapEl.addEventListener("click", e => {
  if (e.target.closest("[data-go]")) return go(1);
  const v = e.target.closest(".v"); if (!v) return;
  toggleSel(+v.dataset.v);
});
// Swipe left/right to change chapter.
let touch = null;
view.addEventListener("touchstart", e => { if (e.touches.length === 1) touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }; lastUserScroll = Date.now(); }, { passive: true });
view.addEventListener("touchend", e => {
  if (!touch) return; const t = e.changedTouches[0]; const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
  if (Math.abs(dx) > 80 && Math.abs(dx) > 2.2 * Math.abs(dy) && Date.now() - touch.t < 600 && !window.getSelection().toString()) go(dx < 0 ? 1 : -1);
  touch = null;
}, { passive: true });
// Hide header and arrows while scrolling down, bring them back on scroll up.
let lastY = 0, lastUserScroll = 0;
view.addEventListener("scroll", () => {
  const y = view.scrollTop, down = y > lastY && y > 80;
  if (Math.abs(y - lastY) > 6) {
    $("#rhead").classList.toggle("hide", down);
    $("#prevBtn").classList.toggle("hide", down); $("#nextBtn").classList.toggle("hide", down);
    lastY = y;
  }
  if (view.scrollHeight - y - view.clientHeight < 40) markRead(POS.b, POS.c);
}, { passive: true });
view.addEventListener("wheel", () => { lastUserScroll = Date.now(); }, { passive: true });
document.addEventListener("keydown", e => {
  if (TAB !== "read" || layers.length || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
  else if (e.key === " " && A.on) { e.preventDefault(); audioToggle(); }
});
$("#refBtn").onclick = () => bookPicker();
$("#aaBtn").onclick = displaySheet;
$("#searchInBtn").onclick = () => showTab("search");
$("#listenBtn").onclick = () => { if (A.on && A.b === POS.b && A.c === POS.c) audioToggle(); else audioStart(POS.b, POS.c, 1); };

/* ---------------- book & chapter picker ---------------- */
function bookPicker() {
  const groups = [...new Set(BIBLE.books.map(b => b.t))];
  const cur = BIBLE.books[POS.b];
  let group = cur.t, open = POS.b, filter = "";
  const box = h(`<div><input class="field" type="search" placeholder="Find a book" autocomplete="off" aria-label="Find a book">
    ${groups.length > 1 ? `<div class="seg" style="margin-top:10px">${groups.map(g => `<button data-g="${escHTML(g)}">${escHTML(g)}</button>`).join("")}</div>` : ""}
    <ul class="booklist"></ul></div>`);
  const list = $(".booklist", box);
  const draw = () => {
    $$("[data-g]", box).forEach(b => b.setAttribute("aria-pressed", b.dataset.g === group));
    const f = filter.toLowerCase().replace(/\s+/g, "");
    list.innerHTML = BIBLE.books.map((bk, i) => {
      if (f ? !bk.n.toLowerCase().replace(/\s+/g, "").includes(f) : bk.t !== group) return "";
      const isOpen = open === i;
      return `<li class="${i === POS.b ? "cur" : ""}"><button data-b="${i}" aria-expanded="${isOpen}"><span>${escHTML(bk.n)}</span><span class="cnt">${bk.c.length} ch</span></button>
        ${isOpen ? `<div class="grid">${bk.c.map((_, c) => `<button data-c="${c}" class="${i === POS.b && c === POS.c ? "cur" : ""}">${c + 1}</button>`).join("")}</div>` : ""}</li>`;
    }).join("") || `<li class="empty">No book matches “${escHTML(filter)}”.</li>`;
  };
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.g) { group = b.dataset.g; filter = ""; $("input", box).value = ""; draw(); }
    else if (b.dataset.b) {
      const i = +b.dataset.b;
      if (BIBLE.books[i].c.length === 1) { closeLayer(); setTimeout(() => openChapter(i, 0, { top: true }), 0); return; }
      open = open === i ? -1 : i; draw();
      const li = b.parentElement; setTimeout(() => li.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30);
    } else if (b.dataset.c) {
      const i = +b.closest("li").querySelector("[data-b]").dataset.b;
      closeLayer(); setTimeout(() => openChapter(i, +b.dataset.c, { top: true }), 0);
    }
  });
  $("input", box).oninput = e => { filter = e.target.value; open = -1; draw(); };
  draw();
  fullPage("Books", box);
  setTimeout(() => { const c = $(".booklist li.cur", box); if (c) c.scrollIntoView({ block: "center" }); }, 30);
}

/* ---------------- verse selection ---------------- */
let SEL = new Set(), selSheet = null;
function toggleSel(v) {
  SEL.has(v) ? SEL.delete(v) : SEL.add(v);
  $$(".v.sel", chapEl).forEach(e => e.classList.remove("sel"));
  SEL.forEach(x => chapEl.querySelector(`[data-v="${x}"]`)?.classList.add("sel"));
  SEL.size ? showSelSheet() : clearSel();
}
function clearSel() {
  SEL.clear(); $$(".v.sel", chapEl).forEach(e => e.classList.remove("sel"));
  if (selSheet) { selSheet.remove(); selSheet = null; }
}
function selRef() {
  const vs = [...SEL].sort((a, b) => a - b), parts = [];
  for (let i = 0; i < vs.length; i++) {
    let j = i; while (j + 1 < vs.length && vs[j + 1] === vs[j] + 1) j++;
    parts.push(j > i ? `${vs[i]}-${vs[j]}` : `${vs[i]}`); i = j;
  }
  return `${BIBLE.books[POS.b].n} ${POS.c + 1}:${parts.join(", ")}`;
}
const selText = () => [...SEL].sort((a, b) => a - b).map(v => plain(verseText(POS.b, POS.c, v))).join(" ") + `\n— ${selRef()} (${shortName(BIBLE.title)})`;
function showSelSheet() {
  const vs = [...SEL].sort((a, b) => a - b), k0 = key(POS.b, POS.c, vs[0]);
  const cur = vs.every(v => HL[key(POS.b, POS.c, v)]) ? HL[k0]?.c : null;
  const allBm = vs.every(v => BM[key(POS.b, POS.c, v)]);
  const html = `<div class="sheet" style="z-index:28;bottom:calc(var(--tab-h) + env(safe-area-inset-bottom));padding-bottom:12px;border-bottom:1px solid var(--line)" role="dialog" aria-label="Selected verses">
    <div class="row" style="margin:2px 0 8px"><b style="flex:1">${escHTML(selRef())}</b><button class="icon-btn" data-a="close" aria-label="Clear selection">${ICON.close}</button></div>
    <div class="colors">${COLORS.map(c => `<button data-hl="${c}" class="${cur === c ? "on" : ""}" style="background:var(--hl-${c})" aria-label="Highlight ${c}"></button>`).join("")}
      <button class="clear" data-hl="none" aria-label="Remove highlight">${ICON.close}</button></div>
    <div class="actions">
      <button data-a="play">${ICON.listen}Play</button>
      <button data-a="copy">${ICON.copy}Copy</button>
      <button data-a="share">${ICON.share}Share</button>
      <button data-a="bm" style="${allBm ? "color:var(--gold)" : ""}">${ICON.bookmark}${allBm ? "Saved" : "Bookmark"}</button>
      <button data-a="note">${ICON.note}${NT[k0] ? "Edit note" : "Note"}</button>
    </div></div>`;
  if (selSheet) selSheet.remove();
  selSheet = h(html); document.body.append(selSheet);
  selSheet.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const ks = vs.map(v => key(POS.b, POS.c, v));
    if (b.dataset.hl) {
      ks.forEach(k => { if (b.dataset.hl === "none") delete HL[k]; else HL[k] = { c: b.dataset.hl, t: Date.now() }; });
      LS.set("hl", HL); renderChapter(); clearSel(); return;
    }
    const a = b.dataset.a;
    if (a === "close") clearSel();
    if (a === "copy") { copyText(selText()); clearSel(); }
    if (a === "share") { shareText(selText()); clearSel(); }
    if (a === "play") { const v = vs[0]; clearSel(); audioStart(POS.b, POS.c, v); }
    if (a === "bm") { ks.forEach(k => allBm ? delete BM[k] : BM[k] = Date.now()); LS.set("bm", BM); toast(allBm ? "Bookmark removed" : "Bookmarked"); renderChapter(); clearSel(); }
    if (a === "note") { const r = selRef(); clearSel(); noteEditor(k0, r); }
  };
}
function noteEditor(k, r) {
  const n = NT[k];
  const box = h(`<div><textarea class="field" placeholder="Write your note…" aria-label="Note">${escHTML(n ? n.text : "")}</textarea>
    <div class="row" style="margin-top:12px">${n ? `<button class="btn" data-a="del" style="color:var(--danger)">${ICON.trash}Delete</button>` : ""}<span class="spacer"></span>
    <button class="btn" data-a="cancel">Cancel</button><button class="btn primary" data-a="save">Save</button></div></div>`);
  box.onclick = e => {
    const a = e.target.closest("button")?.dataset.a; if (!a) return;
    if (a === "save") { const t = $("textarea", box).value.trim(); if (t) NT[k] = { text: t, ref: r || (n && n.ref), t: Date.now() }; else delete NT[k]; LS.set("notes", NT); toast("Note saved"); }
    if (a === "del") { delete NT[k]; LS.set("notes", NT); toast("Note deleted"); }
    closeLayer(); if (TAB === "read") renderChapter(); if (TAB === "saved") renderSaved();
  };
  sheet(r || "Note", box);
  setTimeout(() => $("textarea", box).focus(), 250);
}

/* ---------------- listening (text-to-speech) ---------------- */
const synth = window.speechSynthesis;
const A = { on: false, playing: false, b: 0, c: 0, v: 0, token: 0, intro: false, fin: null, lastStart: 0, sleepAt: 0, sleepEnd: false, wake: null };
let VOICES = [];
function loadVoices() {
  if (!synth) return;
  const all = synth.getVoices();
  const en = all.filter(v => /^en/i.test(v.lang));
  VOICES = (en.length ? en : all).slice().sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}
function score(v) { let s = 0; if (/natural|neural|premium|enhanced|online/i.test(v.name)) s += 4; if (/google|samantha|daniel|aria|jenny|guy|ava|zoe|evan/i.test(v.name)) s += 2; if (/en[-_]US/i.test(v.lang)) s += 1; if (v.localService) s += .5; return s; }
if (synth) { loadVoices(); synth.addEventListener?.("voiceschanged", loadVoices); }
function pickVoice() { return VOICES.find(v => v.voiceURI === S.voice) || VOICES[0] || null; }
function chunks(text) {
  const out = []; let cur = "";
  for (const s of text.match(/[^.!?;:]+[.!?;:]*[”’")]*\s*/g) || [text]) {
    if ((cur + s).length > 220 && cur) { out.push(cur.trim()); cur = ""; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function say(text, token, done) {
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = S.rate;
  let finished = false;
  const fin = () => { if (finished || token !== A.token) return; finished = true; done(); };
  u.onstart = () => { A.started = true; A.fails = 0; };
  u.onend = () => { if (A.started) fin(); else failed(); };
  u.onerror = e => { if (e.error === "interrupted" || e.error === "canceled") return; failed(); };
  // If the phone can't speak at all, stop instead of racing through the Bible.
  const failed = () => { if (finished || token !== A.token) return; if (++A.fails >= 3) { A.fails = 0; audioPause(); toast("Your phone's voice didn't start. Check the volume, or pick a voice in Listening settings."); } else fin(); };
  A.fin = fin; A.started = false; A.lastStart = Date.now();
  synth.speak(u);
}
function speakVerse() {
  const token = A.token, bk = BIBLE.books[A.b], verses = bk.c[A.c];
  if (!A.playing) return;
  if (A.sleepAt && Date.now() >= A.sleepAt) { A.sleepAt = 0; updateSleep(); audioPause(); toast("Sleep timer: stopped"); return; }
  if (A.intro) { A.intro = false; return say(`${bk.n}, chapter ${A.c + 1}.`, token, speakVerse); }
  if (A.v >= verses.length) return chapterDone();
  markNow(); updatePlayer();
  const parts = chunks(plain(verses[A.v]));
  if (S.readNums && bk.numbered !== false) parts.unshift(`${A.v + 1}.`);
  let i = 0;
  const next = () => { if (i < parts.length) say(parts[i++], token, next); else { A.v++; speakVerse(); } };
  next();
}
function chapterDone() {
  markRead(A.b, A.c);
  if (A.sleepEnd) { A.sleepEnd = false; updateSleep(); audioPause(); A.v = 0; toast("Sleep timer: end of chapter"); return; }
  const n = nextCh(A.b, A.c);
  if (S.autoNext && n) {
    A.b = n[0]; A.c = n[1]; A.v = 0; A.intro = S.announce;
    if (TAB === "read" && !layers.length) openChapter(A.b, A.c, { fromAudio: true, top: true, dir: 1 });
    speakVerse();
  } else { audioPause(); A.v = 0; updatePlayer(); }
}
function markNow() {
  $$(".v.now", chapEl).forEach(e => e.classList.remove("now"));
  if (!A.on || A.b !== POS.b || A.c !== POS.c) return;
  const el = chapEl.querySelector(`[data-v="${A.v + 1}"]`);
  if (!el) return;
  el.classList.add("now");
  if (TAB === "read" && Date.now() - lastUserScroll > 5000) {
    const r = el.getBoundingClientRect(), vh = view.clientHeight;
    if (r.top < 80 || r.bottom > vh - 160) view.scrollTo({ top: view.scrollTop + r.top - vh * 0.3, behavior: "smooth" });
  }
}
function audioStart(b, c, v) {
  if (!synth) { toast("This browser can't read aloud. Try Chrome or Safari."); return; }
  A.token++; synth.cancel();
  A.on = true; A.playing = true; A.b = b; A.c = c; A.v = Math.max(0, (v || 1) - 1);
  A.intro = S.announce && A.v === 0;
  if (POS.b !== b || POS.c !== c) openChapter(b, c, { fromAudio: true, v: v > 1 ? v : 0, top: true });
  showPlayer(); wakeOn();
  speakVerse();
}
function audioPause() { A.playing = false; A.token++; synth && synth.cancel(); updatePlayer(); wakeOff(); }
function audioResume() { if (!A.on) return; A.playing = true; A.token++; synth.cancel(); updatePlayer(); wakeOn(); speakVerse(); }
function audioToggle() { A.playing ? audioPause() : audioResume(); }
function audioSeek(dv) {
  const len = BIBLE.books[A.b].c[A.c].length;
  A.v = Math.min(len - 1, Math.max(0, A.v + dv)); A.intro = false;
  if (A.playing) { A.token++; synth.cancel(); speakVerse(); } else { markNow(); updatePlayer(); }
}
function audioChapter(d) {
  const t = d > 0 ? nextCh(A.b, A.c) : prevCh(A.b, A.c); if (!t) return;
  const was = A.playing;
  A.token++; synth.cancel(); A.b = t[0]; A.c = t[1]; A.v = 0; A.intro = S.announce;
  openChapter(A.b, A.c, { fromAudio: true, top: true, dir: d });
  if (was) speakVerse(); else updatePlayer();
}
function audioStop() { audioPause(); A.on = false; A.sleepAt = 0; A.sleepEnd = false; $("#player").hidden = true; document.body.classList.remove("playing"); markNow(); }
// Some phones occasionally skip the "finished speaking" signal; nudge playback along if speech has gone quiet.
setInterval(() => { if (A.playing && synth && !synth.speaking && !synth.pending && Date.now() - A.lastStart > 2500 && A.started && A.fin) A.fin(); }, 1000);
function showPlayer() { $("#player").hidden = false; document.body.classList.add("playing"); updatePlayer(); }
function updatePlayer() {
  if (!A.on) return;
  const len = BIBLE.books[A.b].c[A.c].length;
  $("#plRef").textContent = ref(A.b, A.c);
  $("#plSub").textContent = `Verse ${Math.min(A.v + 1, len)} of ${len} · ${shortName(BIBLE.title)}`;
  $("#plProg").style.width = (100 * Math.min(A.v, len) / len) + "%";
  $("#plIcon").innerHTML = A.playing ? ICON.pause : ICON.play;
  $("#plPlay").setAttribute("aria-label", A.playing ? "Pause" : "Play");
  $("#plSpeed").textContent = (+S.rate).toString().replace(/^0/, "") + "×";
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: ref(A.b, A.c), artist: BIBLE.title, album: "Good Fruit Bible", artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }] });
      navigator.mediaSession.playbackState = A.playing ? "playing" : "paused";
    } catch (e) {}
  }
}
function updateSleep() {
  const el = $("#plSleep");
  if (A.sleepEnd) { el.hidden = false; el.textContent = "☾ ch"; }
  else if (A.sleepAt) { el.hidden = false; el.textContent = "☾ " + Math.max(1, Math.round((A.sleepAt - Date.now()) / 60000)) + "m"; }
  else el.hidden = true;
}
setInterval(updateSleep, 30000);
if ("mediaSession" in navigator) {
  const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
  set("play", audioResume); set("pause", audioPause);
  set("nexttrack", () => audioChapter(1)); set("previoustrack", () => audioChapter(-1));
  set("seekforward", () => audioSeek(1)); set("seekbackward", () => audioSeek(-1));
}
async function wakeOn() { if (!S.wake || !("wakeLock" in navigator)) return; try { if (!A.wake) { A.wake = await navigator.wakeLock.request("screen"); A.wake.addEventListener("release", () => { A.wake = null; }); } } catch (e) {} }
function wakeOff() { if (A.wake) { A.wake.release().catch(() => {}); A.wake = null; } }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && A.playing) wakeOn(); });

$("#plPlay").onclick = audioToggle;
$("#plBack").onclick = () => audioSeek(-1);
$("#plFwd").onclick = () => audioSeek(1);
$("#plPrevCh").onclick = () => audioChapter(-1);
$("#plNextCh").onclick = () => audioChapter(1);
$("#plClose").onclick = audioStop;
$("#plRef").parentElement.onclick = () => { if (POS.b !== A.b || POS.c !== A.c) openChapter(A.b, A.c, { fromAudio: true, v: A.v + 1 }); else showTab("read"); markNow(); };
const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
$("#plSpeed").onclick = () => {
  S.rate = RATES[(RATES.indexOf(+S.rate) + 1) % RATES.length]; saveS(); updatePlayer();
  if (A.playing) { A.token++; synth.cancel(); speakVerse(); }
};
$("#plMore").onclick = listenSheet;

function listenSheet() {
  loadVoices();
  const sleepOpts = [["off", "Off"], ["5", "5 min"], ["15", "15 min"], ["30", "30 min"], ["60", "1 hour"], ["end", "End of chapter"]];
  const curSleep = A.sleepEnd ? "end" : A.sleepAt ? "on" : "off";
  const box = h(`<div>
    <div class="set-row"><label for="l-voice">Voice</label><select class="field" id="l-voice">${VOICES.map(v => `<option value="${escHTML(v.voiceURI)}">${escHTML(v.name)} (${escHTML(v.lang)})</option>`).join("") || "<option>Phone default</option>"}</select></div>
    <div class="set-row" style="display:block"><label>Speed</label><div class="seg" style="margin:10px 0 0">${RATES.map(r => `<button data-r="${r}" aria-pressed="${+S.rate === r}">${r}×</button>`).join("")}</div></div>
    <div class="set-row" style="display:block"><label>Sleep timer</label><div class="chips" style="margin-top:10px">${sleepOpts.map(([k, l]) => `<button class="chip" data-s="${k}" style="${k === curSleep ? "background:var(--brand);color:var(--on-brand)" : ""}">${l}</button>`).join("")}</div>
      ${A.sleepAt ? `<p class="muted" style="margin:8px 0 0">Stops in about ${Math.max(1, Math.round((A.sleepAt - Date.now()) / 60000))} min.</p>` : ""}</div>
    <div class="set-row"><label for="l-an">Say the chapter name first</label><input type="checkbox" class="switch" id="l-an"></div>
    <div class="set-row"><label for="l-nums">Read verse numbers</label><input type="checkbox" class="switch" id="l-nums"></div>
    <div class="set-row"><label for="l-next">Keep going to the next chapter</label><input type="checkbox" class="switch" id="l-next"></div>
    <div class="set-row"><label for="l-wake">Keep screen on while listening</label><input type="checkbox" class="switch" id="l-wake"></div>
    <p class="muted" style="font-size:.85rem;margin:10px 0 0">Voices come from your phone. For more natural ones: iPhone → Settings → Accessibility → Spoken Content → Voices (download an “Enhanced” or “Premium” voice). Android → Settings → Text-to-speech.</p>
  </div>`);
  const sel = $("#l-voice", box); const pv = pickVoice(); if (pv) sel.value = pv.voiceURI;
  sel.onchange = () => { S.voice = sel.value; saveS(); if (A.playing) { A.token++; synth.cancel(); speakVerse(); } else { synth.cancel(); const u = new SpeechSynthesisUtterance("In the beginning was the Word."); const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } u.rate = S.rate; synth.speak(u); } };
  for (const [id, k] of [["l-an", "announce"], ["l-nums", "readNums"], ["l-next", "autoNext"], ["l-wake", "wake"]]) {
    const c = $("#" + id, box); c.checked = !!S[k]; c.onchange = () => { S[k] = c.checked; saveS(); if (k === "wake") (S.wake && A.playing) ? wakeOn() : wakeOff(); };
  }
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.r) { S.rate = +b.dataset.r; saveS(); updatePlayer(); $$("[data-r]", box).forEach(x => x.setAttribute("aria-pressed", x === b)); if (A.playing) { A.token++; synth.cancel(); speakVerse(); } }
    if (b.dataset.s) {
      const s = b.dataset.s; A.sleepEnd = s === "end"; A.sleepAt = /^\d+$/.test(s) ? Date.now() + s * 60000 : 0;
      updateSleep(); toast(s === "off" ? "Sleep timer off" : s === "end" ? "Stops at the end of this chapter" : `Stops in ${b.textContent}`); closeLayer();
    }
  });
  sheet("Listening", box);
}

/* ---------------- search ---------------- */
let INDEX = null, SCOPE = "all";
function buildIndex() {
  if (INDEX) return INDEX;
  INDEX = [];
  BIBLE.books.forEach((bk, b) => bk.c.forEach((vs, c) => vs.forEach((t, i) => INDEX.push({ b, c, v: i + 1, p: plain(t), l: plain(t).toLowerCase() }))));
  return INDEX;
}
const norm = s => s.toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/[^a-z0-9]/g, "");
function findBook(q) {
  const n = norm(q); if (!n) return -1;
  let i = BIBLE.books.findIndex(b => norm(b.n) === n); if (i >= 0) return i;
  i = BIBLE.books.findIndex(b => norm(b.n).startsWith(n)); return i;
}
function parseRef(q) {
  const m = q.trim().match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+))?$/);
  const tryIt = (name, c, v) => { const b = findBook(name); if (b < 0) return null; const C = c ? c - 1 : 0; if (C >= BIBLE.books[b].c.length) return null; return { b, c: C, v: v && v <= BIBLE.books[b].c[C].length ? v : 0 }; };
  if (m) { const r = tryIt(m[1], +m[2], m[3] ? +m[3] : 0); if (r) return r; }
  return /\d/.test(q) ? null : tryIt(q, 0, 0);
}
function drawScope() {
  const groups = [...new Set(BIBLE.books.map(b => b.t))];
  const opts = [["all", "All"], ...groups.map(g => [g, g]), ["book", BIBLE.books[POS.b].n]];
  $("#scope").innerHTML = opts.map(([k, l]) => `<button class="chip" data-s="${escHTML(k)}" aria-pressed="${SCOPE === k}">${escHTML(l)}</button>`).join("");
}
$("#scope").onclick = e => { const b = e.target.closest("button"); if (b) { SCOPE = b.dataset.s; drawScope(); runSearch(); } };
let searchT = 0, LIMIT = 100;
$("#q").addEventListener("input", () => { clearTimeout(searchT); LIMIT = 100; searchT = setTimeout(runSearch, 200); });
$("#q").addEventListener("keydown", e => { if (e.key === "Enter") { const r = parseRef(e.target.value); if (r) openChapter(r.b, r.c, { v: r.v, flash: !!r.v, top: true }); } });
function runSearch() {
  const q = $("#q").value.trim(), out = $("#results");
  drawScope();
  if (q.length < 2) { out.innerHTML = `<div class="empty">${ICON.book}<div>Type a word, phrase in quotes, or a reference.</div></div>`; return; }
  let html = "";
  const r = parseRef(q);
  if (r) html += `<div class="card" style="margin-top:12px"><button class="row" data-go="${r.b},${r.c},${r.v}" style="width:100%;text-align:left">${ICON.book}<b style="flex:1">Go to ${escHTML(ref(r.b, r.c, r.v))}</b>${ICON.chev}</button></div>`;
  const phrase = q.match(/^"(.+)"$/);
  const terms = phrase ? [phrase[1].toLowerCase()] : q.toLowerCase().split(/\s+/).filter(Boolean);
  const inScope = x => SCOPE === "all" || (SCOPE === "book" ? x.b === POS.b : BIBLE.books[x.b].t === SCOPE);
  const hits = buildIndex().filter(x => inScope(x) && terms.every(t => x.l.includes(t)));
  const re = new RegExp("(" + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
  html += `<p class="muted" style="margin:14px 0 4px">${hits.length.toLocaleString()} verse${hits.length === 1 ? "" : "s"}</p><ul class="list">`;
  html += hits.slice(0, LIMIT).map(x => `<li><button class="main" data-go="${x.b},${x.c},${x.v}"><div class="ref">${escHTML(ref(x.b, x.c, x.v))}</div><div class="txt">${escHTML(x.p).replace(re, "<mark>$1</mark>")}</div></button></li>`).join("");
  html += `</ul>`;
  if (hits.length > LIMIT) html += `<p style="text-align:center"><button class="btn" data-more>Show more</button></p>`;
  out.innerHTML = html;
}
$("#results").onclick = e => {
  if (e.target.closest("[data-more]")) { LIMIT += 200; runSearch(); return; }
  const b = e.target.closest("[data-go]"); if (!b) return;
  const [B, C, V] = b.dataset.go.split(",").map(Number);
  openChapter(B, C, { v: V, flash: !!V, top: true });
};

/* ---------------- saved ---------------- */
let SAVED = "hl";
$("#savedSeg").onclick = e => { const b = e.target.closest("button"); if (b) { SAVED = b.dataset.k; renderSaved(); } };
function renderSaved() {
  $$("#savedSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === SAVED));
  let items = [];
  if (SAVED === "hl") items = Object.entries(HL).map(([k, x]) => ({ k, t: x.t, color: x.c }));
  if (SAVED === "bm") items = Object.entries(BM).map(([k, t]) => ({ k, t }));
  if (SAVED === "nt") items = Object.entries(NT).map(([k, x]) => ({ k, t: x.t, note: x.text, label: x.ref }));
  const out = $("#savedList");
  if (SAVED === "hi") {
    const list = HIST.filter(x => BOOKIX[x.b] != null);
    out.innerHTML = list.length ? `<ul class="list">${list.map(x => `<li><button class="main" data-go="${BOOKIX[x.b]},${x.c},0"><div class="ref">${escHTML(x.b)} ${x.c + 1}</div><div class="date">${new Date(x.t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div></button></li>`).join("")}</ul>`
      : `<div class="empty">${ICON.book}<div>Chapters you read will show up here.</div></div>`;
    return;
  }
  items = items.map(x => Object.assign(x, parseKey(x.k) || {})).filter(x => x.b != null).sort((a, b) => b.t - a.t);
  const label = { hl: "Highlights", bm: "Bookmarks", nt: "Notes" }[SAVED];
  if (!items.length) { out.innerHTML = `<div class="empty">${SAVED === "nt" ? ICON.note : ICON.bookmark}<div>No ${label.toLowerCase()} yet. Tap a verse while reading to add one.</div></div>`; return; }
  out.innerHTML = `<ul class="list">${items.map(x => `<li>${x.color ? `<span class="dot" style="background:var(--hl-${x.color})"></span>` : ""}
    <button class="main" data-go="${x.b},${x.c},${x.v}"><div class="ref">${escHTML(x.label || ref(x.b, x.c, x.v))}</div><div class="txt">${verseText(x.b, x.c, x.v)}</div>
    ${x.note ? `<div class="note">${escHTML(x.note)}</div>` : ""}<div class="date">${new Date(x.t).toLocaleDateString([], { dateStyle: "medium" })}</div></button>
    ${SAVED === "nt" ? `<button class="icon-btn" data-edit="${escHTML(x.k)}" aria-label="Edit note">${ICON.note}</button>` : `<button class="icon-btn" data-del="${escHTML(x.k)}" aria-label="Remove">${ICON.trash}</button>`}</li>`).join("")}</ul>`;
}
$("#savedList").onclick = e => {
  const d = e.target.closest("[data-del]"), ed = e.target.closest("[data-edit]"), g = e.target.closest("[data-go]");
  if (d) { if (SAVED === "hl") { delete HL[d.dataset.del]; LS.set("hl", HL); } else { delete BM[d.dataset.del]; LS.set("bm", BM); } renderSaved(); toast("Removed"); return; }
  if (ed) { const k = ed.dataset.edit; noteEditor(k, NT[k]?.ref); return; }
  if (g) { const [B, C, V] = g.dataset.go.split(",").map(Number); openChapter(B, C, { v: V, flash: !!V, top: true }); }
};

/* ---------------- home ---------------- */
function votd() {
  const prefer = /^(David|Asaph|Korah|Proverbs|Psalms?|Preacher|Matthew|Mark|Luke|John|James|Peter|Hebrews|Jude|1st Isaiah|2nd Isaiah|Isaiah|Thomas|Clement)$/i;
  const pool = [];
  let books = BIBLE.books.map((b, i) => i).filter(i => prefer.test(BIBLE.books[i].n));
  if (!books.length) books = BIBLE.books.map((b, i) => i);
  for (const b of books) BIBLE.books[b].c.forEach((vs, c) => vs.forEach((t, i) => { const p = plain(t); if (p.length > 70 && p.length < 230 && /[.!?][”’]?$/.test(p) && /^[A-Z“]/.test(p)) pool.push([b, c, i + 1]); }));
  if (!pool.length) return [0, 0, 1];
  let hsh = 2166136261; for (const ch of today()) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619); }
  return pool[(hsh >>> 0) % pool.length];
}
function streak() { let n = 0; const d = new Date(); if (!DAYS[today()]) d.setDate(d.getDate() - 1); for (;;) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; if (!DAYS[k]) break; n++; d.setDate(d.getDate() - 1); } return n; }
function renderHome() {
  const hr = new Date().getHours(), greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const [vb, vc, vv] = votd();
  const total = BIBLE.books.reduce((s, b) => s + b.c.length, 0), done = Object.keys(READ).length;
  const recent = HIST.filter(x => BOOKIX[x.b] != null).slice(0, 6);
  $("#homePage").innerHTML = `<h1>${greet}</h1>
    <div class="card votd"><p class="eyebrow">Verse of the Day</p><blockquote>${verseText(vb, vc, vv)}</blockquote>
      <div class="row"><span class="ref" style="flex:1">${escHTML(ref(vb, vc, vv))}</span></div>
      <div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn small" data-h="vread">${ICON.book}Read chapter</button><button class="btn small" data-h="vplay">${ICON.listen}Listen</button><button class="btn small" data-h="vshare">${ICON.share}Share</button></div></div>
    <div class="card"><p class="eyebrow">Continue</p><div class="row"><div style="flex:1"><div style="font-family:var(--serif);font-size:1.4rem;color:var(--brand)">${escHTML(ref(POS.b, POS.c))}</div><div class="muted" style="font-size:.85rem">${escHTML(BIBLE.title)}</div></div></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-h="read">${ICON.book}Read</button><button class="btn" data-h="listen">${ICON.head}Listen</button></div></div>
    <div class="card"><p class="eyebrow">Your reading</p><div class="stat"><div><b>${streak()}</b><span>day streak</span></div><div><b>${done}</b><span>of ${total} chapters</span></div><div><b>${Math.round(100 * done / total)}%</b><span>of the Bible</span></div></div></div>
    ${recent.length ? `<div class="card"><p class="eyebrow">Recently read</p><div class="chips">${recent.map(x => `<button class="chip" data-go="${BOOKIX[x.b]},${x.c}">${escHTML(x.b)} ${x.c + 1}</button>`).join("")}</div></div>` : ""}`;
  $("#homePage").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const a = b.dataset.h;
    if (a === "vread") openChapter(vb, vc, { v: vv, flash: true, top: true });
    if (a === "vplay") { openChapter(vb, vc, { v: vv, flash: true, top: true }); audioStart(vb, vc, vv); }
    if (a === "vshare") shareText(`${plain(verseText(vb, vc, vv))}\n— ${ref(vb, vc, vv)} (${shortName(BIBLE.title)})`);
    if (a === "read") showTab("read");
    if (a === "listen") { showTab("read"); audioStart(POS.b, POS.c, 1); }
    if (b.dataset.go) { const [B, C] = b.dataset.go.split(",").map(Number); openChapter(B, C, { top: true }); }
  };
}

/* ---------------- more ---------------- */
function renderMore() {
  const ex = BIBLE.extras || [];
  $("#morePage").innerHTML = `<h1>More</h1>
    ${ex.length ? `<p class="eyebrow">From the book</p><ul class="menu">${ex.map((x, i) => `<li><button data-x="${i}">${/map/i.test(x.title) ? ICON.map : ICON.book}<span>${escHTML(x.title)}</span>${ICON.chev}</button></li>`).join("")}</ul>` : ""}
    <p class="eyebrow">Settings</p><ul class="menu">
      <li><button data-m="display">${ICON.gear}<span>Text &amp; display</span>${ICON.chev}</button></li>
      <li><button data-m="listen">${ICON.head}<span>Listening: voice, speed, sleep timer</span>${ICON.chev}</button></li></ul>
    <p class="eyebrow">Your data</p><ul class="menu">
      <li><button data-m="backup">${ICON.download}<span>Back up highlights &amp; notes</span></button></li>
      <li><label class="mi">${ICON.upload}<span>Restore a backup</span><input type="file" accept=".json,application/json" class="sr" id="restoreIn"></label></li>
      <li><label class="mi">${ICON.swap}<span>Load a different .epub</span><input type="file" accept=".epub,application/epub+zip" class="sr" id="replaceIn"></label></li></ul>
    <p class="eyebrow">Help</p><ul class="menu">
      <li><button data-m="install">${ICON.phone}<span>Put this app on your home screen</span>${ICON.chev}</button></li>
      <li><button data-m="about">${ICON.info}<span>About &amp; privacy</span>${ICON.chev}</button></li></ul>`;
  $("#morePage").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.x) openExtra(+b.dataset.x);
    const m = b.dataset.m;
    if (m === "display") displaySheet();
    if (m === "listen") listenSheet();
    if (m === "backup") { download(`gfv-backup-${today()}.json`, JSON.stringify({ app: "good-fruit-bible", v: 1, hl: HL, bm: BM, notes: NT, history: HIST, read: READ, days: DAYS, settings: S }, null, 1)); toast("Backup saved to your downloads"); }
    if (m === "install") fullPage("Home screen", h(`<div class="prose" style="font-family:var(--sans);font-size:1rem">
      <h2>iPhone (Safari)</h2><p>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</p>
      <h2>Android (Chrome)</h2><p>Tap <b>⋮</b> then <b>Install app</b> (or <b>Add to Home screen</b>).</p>
      <h2>Listening with the screen off</h2><p>Phones pause the built-in voice when the screen locks, so “Keep screen on while listening” is turned on by default. Turn your brightness down, or use the sleep timer at night.</p></div>`));
    if (m === "about") fullPage("About", h(`<div class="prose" style="font-family:var(--sans);font-size:1rem">
      <p><b>Good Fruit Bible</b> is a personal reader for <i>${escHTML(BIBLE.title)}</i>.</p>
      <p>Your book, highlights, bookmarks, notes and reading history are stored only on this device. Nothing is sent anywhere. Reading aloud uses your phone's own voices.</p>
      <p>Loaded ${new Date(BIBLE.importedAt || Date.now()).toLocaleDateString([], { dateStyle: "long" })} · ${BIBLE.books.length} books · ${BIBLE.books.reduce((s, b) => s + b.c.length, 0)} chapters · ${BIBLE.books.reduce((s, b) => s + b.c.reduce((t, c) => t + c.length, 0), 0).toLocaleString()} verses.</p></div>`));
  };
  $("#restoreIn").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text()); if (d.app !== "good-fruit-bible") throw 0;
      HL = Object.assign(HL, d.hl); BM = Object.assign(BM, d.bm); NT = Object.assign(NT, d.notes); READ = Object.assign(READ, d.read); DAYS = Object.assign(DAYS, d.days);
      if (Array.isArray(d.history)) HIST = d.history.concat(HIST).slice(0, 100);
      LS.set("hl", HL); LS.set("bm", BM); LS.set("notes", NT); LS.set("read", READ); LS.set("days", DAYS); LS.set("history", HIST);
      toast("Backup restored");
    } catch (err) { toast("That isn't a Good Fruit Bible backup file."); }
  };
  $("#replaceIn").onchange = e => { const f = e.target.files[0]; if (f) importEpub(f, true); };
}
function openExtra(i) {
  const x = BIBLE.extras[i];
  const html = x.html.replace(/src="gfvimg:([^"]+)"/g, (m, p) => `src="${IMG.get(p) || ""}"`);
  fullPage(x.title, h(`<div class="prose">${html}</div>`));
}

/* ---------------- loading ---------------- */
async function importEpub(file, replacing) {
  const msg = $("#welcomeMsg");
  const status = t => { if (replacing) toast(t); else msg.textContent = t; };
  try {
    const data = await GFVEpub.parse(file, status);
    const images = data.images; delete data.images;
    let saved = true;
    try { await idbSet("bible", data); await idbSet("images", images); } catch (e) { saved = false; console.warn(e); }
    if (replacing && saved) { toast("Loaded " + data.title); setTimeout(() => location.reload(), 600); return; }
    start(data, images);
    if (!saved) storageNotice();
  } catch (err) {
    console.error(err);
    if (replacing) toast(err.message || "Couldn't read that file.");
    else msg.innerHTML = `<span class="err">${escHTML(err.message || "Couldn't read that file.")}</span>`;
  }
}
// The phone refused storage (a private/Secret tab, blocked site data, or the page opened as a file rather than from the website).
// The book still works now, but it can't be kept for next time, so say why and how to fix it.
function storageNotice() {
  const local = !/^https?:$/.test(location.protocol);
  fullPage("Not saved on this phone", h(`<div class="prose" style="font-family:var(--sans);font-size:1rem">
    <p>Your Bible is open and works now, but this browser won't let it be <b>saved</b>, so you'd have to choose the file again next time.</p>
    ${local ? `<p>It looks like the app was opened <b>from a file</b> (for example from the zip). Phones block saving for files. Open it from the website instead:</p>`
      : `<p>This usually happens in a <b>private / Secret tab</b>, or when the browser is set to <b>block site data or cookies</b>. Open it in a normal tab:</p>`}
    <p><b>natebrown77777.github.io/brown-calendar/bible/</b></p>
    <p>Then add it to your home screen (Chrome: ⋮ → Install app; Samsung Internet: ≡ → Add page to → Home screen).</p>
    <p>If it still happens, check the browser's settings: Site settings → Cookies / On-device site data → allow.</p></div>`));
}
$("#epubInput").onchange =e => { const f = e.target.files[0]; if (f) importEpub(f); };

function start(data, images) {
  BIBLE = data; INDEX = null;
  BOOKIX = {}; BIBLE.books.forEach((b, i) => { BOOKIX[b.n] = i; });
  for (const u of IMG.values()) URL.revokeObjectURL(u);
  IMG = new Map(); if (images) for (const [p, blob] of images) IMG.set(p, URL.createObjectURL(blob));
  if (!BIBLE.books[POS.b] || !BIBLE.books[POS.b].c[POS.c]) POS = { b: 0, c: 0 };
  $("#verLabel").textContent = shortName(BIBLE.title);
  $("#welcome").hidden = true;
  renderChapter();
  DAYS[today()] = 1; LS.set("days", DAYS);
  showTab(LS.get("tab", "home") === "read" ? "read" : "home");
}
async function boot() {
  applySettings();
  let data = null, images = null;
  try { data = await idbGet("bible"); images = await idbGet("images"); } catch (e) {}
  if (!data) {
    // Optional: a copy bundled with the app at data/bible.json.
    try { const r = await fetch("data/bible.json"); if (r.ok) data = await r.json(); } catch (e) {}
  }
  if (data) start(data, images);
  else $("#welcome").hidden = false;
}
boot();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
