// Turns a reflowable-ebook PDF (like the calibre-made Dune Saga PDF) into clean,
// structured text: books -> sections (chapters) -> blocks (paragraphs, epigraphs...).
// Runs entirely on the reader's own device. Nothing is uploaded anywhere.

const SKIP_TITLES = /^(title page|copyright|contents|praise for|books by)/i;
const LIG = { '\uFB00': 'ff', '\uFB01': 'fi', '\uFB02': 'fl', '\uFB03': 'ffi', '\uFB04': 'ffl', '\uFB05': 'st', '\uFB06': 'st' };
const clean = s => s.replace(/[\uFB00-\uFB06]/g, c => LIG[c]).replace(/\u00AD/g, '').replace(/\s+/g, ' ');

async function destPage(doc, dest) {
  try {
    if (typeof dest === 'string') dest = await doc.getDestination(dest);
    if (!dest) return null;
    const ref = dest[0];
    if (typeof ref === 'number') return ref;
    return await doc.getPageIndex(ref);
  } catch { return null; }
}

async function readOutline(doc) {
  const outline = (await doc.getOutline()) || [];
  const books = [];
  for (const top of outline) {
    const start = await destPage(doc, top.dest);
    if (start == null) continue;
    const kids = [];
    for (const k of top.items || []) {
      const p = await destPage(doc, k.dest);
      if (p != null) kids.push({ title: clean(k.title).trim(), start: p });
    }
    books.push({ title: clean(top.title).trim(), start, kids });
  }
  return books;
}

function pageLines(items) {
  // Group text items that share a baseline into lines.
  const lines = [], caps = [];
  let cur = null;
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const size = Math.hypot(it.transform[0], it.transform[1]);
    const x = it.transform[4], y = it.transform[5];
    if (it.str.trim().length <= 2 && size > 30 && /^[\p{L}\p{N}“"‘']+$/u.test(it.str.trim())) { caps.push({ x, y, size, w: it.width, text: it.str.trim() }); continue; }
    if (cur && Math.abs(cur.y - y) < 2) {
      const gap = x - cur.endX;
      cur.text += (gap > size * 0.2 && !/\s$/.test(cur.text) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
      cur.endX = x + it.width; cur.size = Math.max(cur.size, size);
    } else {
      cur = { x, y, endX: x + it.width, size, text: it.str };
      lines.push(cur);
    }
  }
  // A drop cap belongs to the top line sitting right beside it.
  for (const c of caps) {
    let best = null;
    for (const l of lines) if (l.x > c.x && l.y >= c.y - 4 && l.y <= c.y + c.size * 0.85 && (!best || l.y > best.y)) best = l;
    if (best) { best.cap = c.text; best.text = c.text + best.text.replace(/^\s+/, ''); best.dropCap = true; }
  }
  for (const l of lines) { l.text = clean(l.text).trim(); l.size = Math.round(l.size * 10) / 10; }
  return lines.filter(l => l.text);
}

function mode(arr) {
  const m = new Map(); let best = null, bc = -1;
  for (const v of arr) { const c = (m.get(v) || 0) + 1; m.set(v, c); if (c > bc) { bc = c; best = v; } }
  return best;
}

function joinText(a, b) {
  if (/[—–-]$/.test(a) && !/\s[—–-]$/.test(a)) return a + b;
  if (/…$/.test(a) && /^[…]/.test(b)) return a + b;
  if (/^—\S/.test(b) && /[\p{L}\p{N},.!?’”]$/u.test(a)) return a + b; // a dash that wrapped to the next line
  return a + ' ' + b;
}

// Build blocks for one section from its pages' lines.
function buildBlocks(pages, body) {
  const blocks = [];
  let cur = null, dropX = null;
  const push = (t, line, page) => { cur = { t, text: line.text, page, x: line.x }; blocks.push(cur); };
  for (const { lines, page } of pages) {
    let prevY = null;
    for (const line of lines) {
      const rel = line.size / body.size;
      const kind = rel > 1.25 ? 'h' : rel < 0.95 ? 'epi' : 'p';
      const gap = prevY == null ? 0 : prevY - line.y;
      prevY = line.y;
      if (kind === 'h') {
        if (cur && cur.t === 'h' && gap < line.size * 1.8) cur.text += ' ' + line.text; else push('h', line, page);
        continue;
      }
      if (kind === 'epi') {
        const isAttr = /^[—–]/.test(line.text);
        if (isAttr) { push('attr', line, page); continue; }
        if (cur && cur.t === 'attr' && line.x > cur.x - 40 && gap < line.size * 1.6) { cur.text += ' ' + line.text; continue; }
        const newPara = !cur || cur.t !== 'epi' || gap > line.size * 1.75 || line.x > cur.x + 6;
        if (newPara) push('epi', line, page); else { cur.text = joinText(cur.text, line.text); }
        continue;
      }
      // body text
      if (/^[—–]/.test(line.text) && cur && (cur.t === 'epi' || cur.t === 'attr')) { push('attr', line, page); continue; }
      const besideCap = dropX != null && !line.dropCap && Math.abs(line.x - dropX) < 3;
      if (!besideCap) dropX = null;
      const indented = line.x > body.left + 8 && !besideCap;
      const bigGap = gap > body.lead * 1.9;
      if (bigGap && cur && cur.t === 'p') blocks.push({ t: 'sep', page });
      if (!cur || cur.t !== 'p' || indented || bigGap || line.dropCap || blocks[blocks.length - 1].t === 'sep') {
        push('p', line, page);
        if (line.dropCap) { cur.drop = line.cap; dropX = line.x; }
      } else cur.text = joinText(cur.text, line.text);
    }
  }
  for (const b of blocks) delete b.x;
  // A lone heading at the very end belongs to the next part (e.g. "APPENDIXES").
  while (blocks.length > 1 && blocks[blocks.length - 1].t === 'h') blocks.pop();
  return blocks;
}

// The book's glossary comes out as one run-on stream; split it back into entries.
function rebuildGlossary(blocks) {
  const head = [], rest = [];
  let started = false;
  for (const b of blocks) {
    if (!started && b.t === 'sep') { started = true; continue; }
    (started ? rest : head).push(b);
  }
  if (!rest.length) return blocks;
  const all = rest.filter(b => b.text).map(b => b.text).join(' ');
  const W = "[A-Z][A-Z’'\\-]*";
  const re = new RegExp(`(?:^|\\s)(?:[A-Z]\\s)?(${W}(?:,? ${W})*(?: (?:or|and) ${W}(?:,? ${W})*)?)( \\([^)]{1,60}\\))?:\\s`, 'g');
  const hits = [];
  let m;
  while ((m = re.exec(all))) hits.push({ term: m[1], pre: m[2] ? m[2].trim() + ' ' : '', at: m.index, body: m.index + m[0].length });
  if (hits.length < 50) return blocks;
  const out = head.slice();
  hits.forEach((h, i) => {
    const text = all.slice(h.body, i + 1 < hits.length ? hits[i + 1].at : all.length).trim();
    out.push({ t: 'term', term: h.term, text: h.pre + text, page: rest[0].page });
  });
  return out;
}

// Calibre glues a one-letter drop cap ("A", "I") to the next word: "Iam", "Aman".
// Use the books' own vocabulary to decide when a space belongs there.
function fixDropCapSpaces(books) {
  const freq = new Map();
  for (const b of books) for (const s of b.sections) for (const x of s.blocks) if (x.text)
    for (const w of x.text.toLowerCase().match(/[a-z’']+/g) || []) freq.set(w, (freq.get(w) || 0) + 1);
  for (const b of books) for (const s of b.sections) for (const x of s.blocks) {
    if (!x.drop || !/^[AI]$/.test(x.drop)) continue;
    const m = x.text.match(/^([AI])([a-z’']+)/);
    if (!m) continue;
    const joined = (m[1] + m[2]).toLowerCase(), rest = m[2];
    if ((freq.get(rest) || 0) > 20 * (freq.get(joined) || 0) && (freq.get(rest) || 0) >= 3) x.text = m[1] + ' ' + x.text.slice(1);
  }
}

export async function extractPdf(pdfjs, data, onProgress = () => {}) {
  const doc = await pdfjs.getDocument({ data, verbosity: 0, isEvalSupported: false }).promise;
  const n = doc.numPages;
  const outline = await readOutline(doc);
  if (!outline.length) throw new Error('This PDF has no table of contents (bookmarks), so chapters cannot be detected.');

  // Pass 1: lines for every page.
  const allLines = new Array(n);
  for (let i = 0; i < n; i++) {
    const page = await doc.getPage(i + 1);
    const tc = await page.getTextContent();
    allLines[i] = pageLines(tc.items);
    page.cleanup();
    if (i % 25 === 0) onProgress(i / n * 0.95, `Reading page ${i + 1} of ${n}`);
  }
  // Body metrics per page range (each book in a collection can have its own font size).
  const metrics = (from, to) => {
    const sz = [], lf = [], ld = [];
    for (let p = from; p <= to; p++) {
      const lines = allLines[p] || [];
      for (let k = 0; k < lines.length; k++) {
        const l = lines[k];
        if (l.text.length > 25) sz.push(l.size);
        if (k && lines[k - 1].size === l.size && lines[k - 1].y > l.y) ld.push(Math.round(lines[k - 1].y - l.y));
      }
    }
    const size = mode(sz);
    for (let p = from; p <= to; p++) for (const l of allLines[p] || []) if (l.size === size && l.text.length > 25) lf.push(Math.round(l.x));
    return { size, left: mode(lf), lead: mode(ld) };
  };
  const body = metrics(0, n - 1);

  // Pass 2: structure from outline.
  const flat = [];
  outline.forEach((b, bi) => {
    flat.push({ bi, title: b.title, start: b.start, top: true });
    b.kids.forEach(k => flat.push({ bi, title: k.title, start: k.start }));
  });
  flat.sort((a, b) => a.start - b.start);
  for (let i = 0; i < flat.length; i++) flat[i].end = (i + 1 < flat.length ? flat[i + 1].start : n) - 1;

  const books = outline.filter(b => b.kids.length).map(b => {
    const last = flat.filter(f => f.bi === outline.indexOf(b)).reduce((m, f) => Math.max(m, f.end), b.start);
    return { title: b.title, sections: [], body: metrics(b.start, last) };
  });
  const bookIndex = new Map(outline.map((b, i) => [i, books.indexOf(b)]));
  outline.forEach((b, i) => bookIndex.set(i, books.findIndex(x => x.title === b.title)));

  for (const s of flat) {
    if (s.top) continue;
    const bk = books[bookIndex.get(s.bi)];
    if (!bk || SKIP_TITLES.test(s.title)) continue;
    const pages = [];
    for (let p = s.start; p <= Math.max(s.start, s.end); p++) pages.push({ page: p + 1, lines: allLines[p] || [] });
    let blocks = buildBlocks(pages, bk.body);
    // Pages that are pictures (e.g. the map) have almost no text: show the page image instead.
    const chars = pages.reduce((a, p) => a + p.lines.reduce((x, l) => x + l.text.length, 0), 0);
    const kind = /^book (one|two|three)|^part /i.test(s.title) ? 'part'
      : /^chapter|^epilogue|^prologue|^\d+$/i.test(s.title) ? 'chapter' : 'extra';
    if (/^terminology/i.test(s.title)) blocks = rebuildGlossary(blocks);
    if (kind === 'part') blocks = [];
    else if (chars < 40) blocks = pages.map(p => ({ t: 'img', page: p.page }));
    if (blocks[0] && blocks[0].t === 'h') blocks[0].heading = true;
    bk.sections.push({ title: s.title, kind, startPage: s.start + 1, blocks });
  }
  fixDropCapSpaces(books);
  onProgress(1, 'Done');
  return { version: 1, pageCount: n, body, books };
}
