/* Reads a Good Fruit Version .epub on the phone itself and turns it into books → chapters → verses.
   Nothing is uploaded anywhere: the file is unzipped with the browser's own DecompressionStream. */
(function (global) {
  "use strict";

  async function unzip(buf) {
    const dv = new DataView(buf);
    const u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("This file isn't a valid .epub (zip) file.");
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = new Map();
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      files.set(name, { method, csize, local });
      p += 46 + nlen + elen + clen;
    }
    async function read(name) {
      const f = files.get(name);
      if (!f) return null;
      const start = f.local + 30 + dv.getUint16(f.local + 26, true) + dv.getUint16(f.local + 28, true);
      const data = u8.subarray(start, start + f.csize);
      if (f.method === 0) return data.slice();
      if (f.method !== 8) throw new Error("Unsupported compression in epub.");
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    return { files, read, async text(name) { const b = await read(name); return b ? dec.decode(b) : null; } };
  }

  const dirOf = p => p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "";
  function resolve(base, rel) {
    const parts = (dirOf(base) + rel.split("#")[0]).split("/");
    const out = [];
    for (const s of parts) { if (s === "..") out.pop(); else if (s && s !== ".") out.push(s); }
    return out.join("/");
  }
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const xml = s => new DOMParser().parseFromString(s, "application/xhtml+xml");
  const hasClass = (el, c) => el.classList && el.classList.contains(c);

  /* One chapter's paragraphs → verse HTML strings. God's words (span.divine) become <b>, even across verse breaks. */
  function chapterVerses(paras) {
    const verses = []; let cur = null; const pre = [];
    function push(text, bold) { (cur || pre).push([text, bold]); }
    function walk(node, bold) {
      for (const ch of node.childNodes) {
        if (ch.nodeType === 3) push(ch.nodeValue, bold);
        else if (ch.nodeType === 1) {
          const tag = ch.localName;
          if (tag === "sup" && hasClass(ch, "vn")) { cur = []; verses.push(cur); }
          else if (hasClass(ch, "divine") || tag === "b" || tag === "strong") walk(ch, true);
          else walk(ch, bold);
        }
      }
    }
    paras.forEach((p, i) => { if (i) push(" ", false); walk(p, false); });
    const html = segs => {
      let out = "", open = false;
      for (const [t, b] of segs) {
        if (b !== open) { out += b ? "<b>" : "</b>"; open = b; }
        out += esc(t);
      }
      if (open) out += "</b>";
      return out.replace(/\s+/g, " ").replace(/<b>\s*<\/b>/g, "").replace(/\s+<\/b>/g, "</b> ").replace(/<b>\s+/g, " <b>").replace(/\s+/g, " ").trim();
    };
    let list = verses.map(html);
    const lead = html(pre);
    if (!list.length && lead) {
      // An edition without verse numbers (e.g. one made for a text-to-speech app): split into sentences.
      list = lead.match(/[^.!?]+(?:[.!?]+[”’")]*|$)\s*/g).map(s => s.trim()).filter(Boolean);
      return { verses: list, numbered: false };
    }
    if (lead && list.length) list[0] = lead + " " + list[0];
    return { verses: list, numbered: true };
  }

  async function parse(file, onProgress) {
    const say = m => onProgress && onProgress(m);
    say("Opening the file…");
    const zip = await unzip(await file.arrayBuffer());
    const container = await zip.text("META-INF/container.xml");
    if (!container) throw new Error("This doesn't look like an epub book.");
    const opfPath = xml(container).querySelector("rootfile").getAttribute("full-path");
    const opf = xml(await zip.text(opfPath));
    const title = (opf.getElementsByTagNameNS("*", "title")[0] || {}).textContent || "My Bible";
    const manifest = {};
    for (const it of opf.getElementsByTagNameNS("*", "item")) {
      manifest[it.getAttribute("id")] = { href: resolve(opfPath, it.getAttribute("href")), type: it.getAttribute("media-type"), props: it.getAttribute("properties") || "" };
    }
    const spine = [...opf.getElementsByTagNameNS("*", "itemref")].map(r => manifest[r.getAttribute("idref")]).filter(Boolean)
      .filter(m => /xhtml|html/.test(m.type));

    const books = [], extras = [], images = new Map(), groups = {};
    let i = 0;
    for (const item of spine) {
      i++;
      say(`Reading ${i} of ${spine.length}…`);
      const doc = xml(await zip.text(item.href));
      const body = doc.getElementsByTagName("body")[0];
      if (!body) continue;
      // Table of contents with testament headings: remember which testament each book belongs to.
      if (body.querySelector(".toc-group")) {
        let g = "";
        for (const el of body.querySelectorAll(".toc-group, a[href]")) {
          if (hasClass(el, "toc-group")) g = el.textContent.trim();
          else groups[resolve(item.href, el.getAttribute("href"))] = g;
        }
        continue;
      }
      if (body.querySelector("nav") || body.querySelector("section.toc")) continue;
      const bt = body.querySelector("h1.book-title");
      if (bt) {
        const chapters = []; let numbered = true; let paras = null;
        const flush = () => { if (paras) { const r = chapterVerses(paras); numbered = numbered && r.numbered; chapters.push(r.verses); } };
        for (const el of body.children) {
          if (el.localName === "h2" && hasClass(el, "chapter")) { flush(); paras = []; }
          else if (paras && el.localName === "p") paras.push(el);
        }
        flush();
        if (chapters.length) books.push({ n: bt.textContent.trim(), href: item.href, c: chapters, numbered });
        continue;
      }
      // Front and back matter (preface, notes, glossary, maps).
      for (const bad of body.querySelectorAll("script, style, iframe, object, embed")) bad.remove();
      for (const el of body.querySelectorAll("*")) {
        for (const a of [...el.attributes]) if (/^on/i.test(a.name) || a.name === "style") el.removeAttribute(a.name);
      }
      for (const a of [...body.querySelectorAll("a")]) a.replaceWith(...a.childNodes);
      for (const img of body.querySelectorAll("img")) {
        const path = resolve(item.href, img.getAttribute("src") || "");
        const bytes = await zip.read(path);
        if (bytes) {
          const type = /\.png$/i.test(path) ? "image/png" : /\.svg$/i.test(path) ? "image/svg+xml" : "image/jpeg";
          images.set(path, new Blob([bytes], { type }));
          img.setAttribute("src", "gfvimg:" + path);
        }
        img.setAttribute("loading", "lazy");
      }
      const h1s = [...body.querySelectorAll("h1")];
      const name = h1s.map(h => h.textContent.trim()).find(t => t && !/^front matter$/i.test(t)) || "Introduction";
      let htmlStr = new XMLSerializer().serializeToString(body).replace(/^<body[^>]*>/, "").replace(/<\/body>$/, "").replace(/ xmlns(:\w+)?="[^"]*"/g, "");
      extras.push({ id: "x" + extras.length, title: /Good Fruit Version|tp-title/.test(htmlStr) && extras.length === 0 ? "Preface" : name, html: htmlStr });
    }
    if (!books.length) throw new Error("No Bible books were found in this file. Choose the Good Fruit Version epub.");
    const firstGroup = Object.values(groups)[0] || "";
    for (const b of books) { b.t = groups[b.href] || firstGroup || "Bible"; delete b.href; }
    say("Saving to your phone…");
    return { title: title.trim(), books, extras, images, importedAt: Date.now() };
  }

  global.GFVEpub = { parse };
})(self);
