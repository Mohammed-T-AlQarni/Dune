import { db, store } from './db.js?v=2';
import { extractPdf } from './extract.js?v=2';
import { CHARACTERS, TREES, EXTRA_TERMS, TIMELINE, HOUSES, STAGES, COMMON } from './lore.js?v=2';
import { buildMap, zoomable } from './map.js?v=2';
import { soundscape, music, LAYERS, defaultLevels, setSleepTimer } from './audio.js?v=2';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let pdfjsP = null;
const pdfjs = () => pdfjsP ||= import('../vendor/pdfjs/pdf.min.mjs').then(m => {
  m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return m;
});

// ———————————————————————————————— state
const NARROW = Math.min(screen.width, screen.height) < 600;
const DEFAULTS = { theme: 'arrakeen', font: 'literata', size: 20, lead: 1.6, width: 36, mode: 'pages', spread: true,
  justify: !NARROW, hyph: true, lex: true, dim: 0, warm: 0, rest: false, wake: false, rate: 1 };
const S = () => ({ ...DEFAULTS, ...store.get('settings', {}) });
const setS = patch => store.set('settings', { ...S(), ...patch });

let LIB = null;           // extracted books
let BOOKMETA = [];        // per book: { words, secWords[], secStart[] }
let GLOSS = new Map();    // key -> { term, text, at, src }
let LEXRE = null;

const THEMES = [
  ['arrakeen', 'Arrakeen', '#120d09', '#dccdb1'], ['deep', 'Deep desert', '#000', '#c8b89b'], ['sietch', 'Sietch', '#1c1713', '#e3d6bf'],
  ['caladan', 'Caladan', '#0c1317', '#cfd9d6'], ['giedi', 'Giedi Prime', '#0b0b0b', '#bdbdbd'], ['day', 'Day', '#efe3cb', '#3a2b1b'],
];
const FONTS = [['literata', 'Literata', "'Literata', Georgia, serif"], ['garamond', 'Garamond', "'EB Garamond', Garamond, Georgia, serif"],
  ['atkinson', 'Hyperlegible', "'Atkinson Hyperlegible', system-ui, sans-serif"], ['system', 'Sans', "system-ui, -apple-system, 'Segoe UI', sans-serif"]];
const COLORS = [['spice', '#de8c3a'], ['water', '#5a96e6'], ['blood', '#c83c37'], ['fremen', '#6eaa5a']];
const SHORT = ['Dune', 'Messiah', 'Children', 'God Emperor', 'Heretics', 'Chapterhouse'];

// ———————————————————————————————— boot
async function boot() {
  await store.load(['settings', 'pos', 'posByBook', 'bookmarks', 'highlights', 'stats', 'furthest', 'spoiler',
    'sound.levels', 'sound.master', 'music.tracks', 'music.volume', 'music.mode', 'sound.sleepAt', 'mig']);
  applySettings();
  try { navigator.storage?.persist?.(); } catch {}
  LIB = await db.get('files', 'library');
  document.fonts?.ready.then(() => relayoutKeep());
  document.fonts?.addEventListener?.('loadingdone', () => relayoutKeep());
  if (LIB) { await migrate(); prepare(); showLibrary(); } else { store.set('mig', 2); showImport(); }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}

// One-time tidy-up for libraries made with the first version of the app.
async function migrate() {
  if (store.get('mig', 0) >= 2) return;
  // Stray spaces around em dashes ("Dune —Desert Planet") came from line breaks in the PDF.
  const hl = store.get('highlights', []);
  LIB.books.forEach((bk, b) => bk.sections.forEach((sec, s) => sec.blocks.forEach((x, i) => {
    if (!x.text || !/\S —\S|\S— \S/.test(x.text)) return;
    const cut = []; let m; const re = /(?<=[\p{L}\p{N},.!?…’”]) (?=—[\p{L}“‘])|(?<=[\p{L}]—) (?=[\p{L}“‘])/gu;
    while ((m = re.exec(x.text))) { cut.push(m.index); re.lastIndex = m.index + 1; }
    if (!cut.length) return;
    x.text = x.text.replace(re, '');
    for (const h of hl) if (h.b === b && h.s === s) for (const g of h.segs) if (g.i === i) { const sh = p => p - cut.filter(c => c < p).length; g.a = sh(g.a); g.z = sh(g.z); }
  })));
  await db.set('files', 'library', LIB);
  store.set('highlights', hl);
  // Opening the map or an appendix used to count as "read this far" and switch off the spoiler shield.
  const pb = store.get('posByBook', {});
  let far = { b: 0, frac: 0 };
  prepare();
  for (const [b, p] of Object.entries(pb)) { const sec = LIB.books[b]?.sections[p.s]; if (!sec || sec.kind === 'extra') continue; const f = bookFrac(p); if (+b > far.b || (+b === far.b && f > far.frac)) far = { b: +b, frac: f }; }
  store.set('furthest', far);
  // Justified text leaves wide gaps on a narrow phone column.
  if (NARROW && store.get('settings')) setS({ justify: false });
  store.set('mig', 2);
}

function prepare() {
  BOOKMETA = LIB.books.map(b => {
    const secWords = [], secStart = []; let total = 0;
    for (const s of b.sections) {
      let w = 0; s.cum = [];
      for (const x of s.blocks) { s.cum.push(w); if (x.text) w += x.text.split(' ').length; }
      s.words = w; secStart.push(total); secWords.push(w); total += w;
    }
    let last = b.sections.length - 1;
    while (last > 0 && b.sections[last].kind === 'extra') last--;
    return { words: total, secWords, secStart, last, story: secStart[last] + secWords[last] };
  });
  buildGlossary();
}

function buildGlossary() {
  GLOSS = new Map();
  const add = (term, text, at, src) => {
    const variants = term.split(/ (?:or|and) /);
    for (let v of variants) {
      v = v.trim();
      const m = v.match(/^(.+?), (.+)$/);
      const keys = m ? [`${m[2]} ${m[1]}`, m[1]] : [v];
      if (m && /^(THE|BENE GESSERIT|IMPERIAL|DEFENSIVE|POISON|BUTLERIAN)$/.test(m[2])) keys.splice(0, 1, `${m[2]} ${m[1]}`);
      for (const k of keys) { const key = k.toLowerCase().replace(/[’']/g, '’'); if (!GLOSS.has(key)) GLOSS.set(key, { term, text, at, src }); }
    }
  };
  for (const b of LIB.books) for (const s of b.sections) for (const x of s.blocks) if (x.t === 'term') add(x.term, x.text, 1, 'Terminology of the Imperium');
  for (const e of EXTRA_TERMS) add(e.term, e.text, e.at, 'Arrakis Reader notes');
  const keys = [...GLOSS.keys()].filter(k => k.length > 3 && !COMMON.has(k)).sort((a, b) => b.length - a.length)
    .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/’/g, "['’]"));
  LEXRE = new RegExp(`\\b(${keys.join('|')})\\b`, 'gi');
}

function lookupTerm(raw) {
  let k = raw.toLowerCase().replace(/[“”"().,;:!?]/g, '').replace(/'/g, '’').trim();
  const stage = spoilerStage();
  for (const cand of [k, k.replace(/’s$/, ''), k.replace(/s$/, ''), k.replace(/es$/, '')]) {
    const e = GLOSS.get(cand);
    if (e) return e.at <= stage ? e : { term: e.term, text: 'Hidden by your spoiler shield until you read further.', src: '' };
  }
  return null;
}

// ———————————————————————————————— settings
function applySettings() {
  const s = S(), b = document.body, r = document.documentElement.style;
  b.dataset.theme = s.theme;
  r.setProperty('--size', s.size + 'px');
  r.setProperty('--lead', s.lead);
  r.setProperty('--measure', (s.width * 0.85).toFixed(2) + 'em');
  r.setProperty('--font-read', FONTS.find(f => f[0] === s.font)?.[2] || FONTS[0][2]);
  r.setProperty('--dim', s.dim); r.setProperty('--warm', s.warm);
  b.classList.toggle('mode-pages', s.mode === 'pages'); b.classList.toggle('mode-scroll', s.mode === 'scroll');
  const flow = $('#flow');
  flow.classList.toggle('justify', s.justify); flow.classList.toggle('hyph', s.hyph);
  $('meta[name=theme-color]').content = THEMES.find(t => t[0] === s.theme)?.[2] || '#0e0a07';
}

// ———————————————————————————————— views
function show(id) { $$('.view').forEach(v => v.hidden = v.id !== id); hidePanels(); }

// —— Back button / back gesture support: every screen and panel is a history step.
function navPush(state) { try { history.pushState(state, ''); } catch {} }
function navReplace(state) { try { history.replaceState(state, ''); } catch {} }
function goLibrary() {
  savePos();
  if (history.state && history.state.view === 'reader' && !history.state.panel) history.back();
  else showLibrary();
}
addEventListener('popstate', () => {
  if ($('#note-dlg').open) $('#note-dlg').close();
  if (anyPanelOpen() || !$('#pop').hidden || !$('#lookup').hidden) { hidePanels(); return; }
  if (!$('#view-reader').hidden) { savePos(); showLibrary(); }
});

function showImport() {
  show('view-import');
  const input = $('#file-input'), drop = $('#drop');
  input.onchange = () => input.files[0] && importPdf(input.files[0]);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) importPdf(f); };
  $('#import-restore').onclick = () => $('#bk-import').click();
}

async function importPdf(file) {
  const prog = $('#import-progress'), fill = $('.fill', prog), label = $('.label', prog), err = $('#import-error');
  err.textContent = ''; prog.hidden = false; $('#drop').hidden = true;
  try {
    const buf = await file.arrayBuffer();
    const pdfBlob = new Blob([buf.slice(0)], { type: 'application/pdf' }); // pdf.js takes ownership of the buffer it reads
    const lib = await extractPdf(await pdfjs(), new Uint8Array(buf), (p, msg) => { fill.style.width = (p * 100).toFixed(1) + '%'; label.textContent = msg; });
    if (!lib.books.length) throw new Error('No books were found in this PDF.');
    label.textContent = 'Saving to this device…';
    await db.set('files', 'pdf', pdfBlob);
    await db.set('files', 'library', lib);
    LIB = lib; pdfDoc = null; await db.del('files', 'covers'); COVERS = []; mapP = null; store.set('mig', 2); prepare();
    toast(`Ready: ${lib.books.length} books, ${lib.books.reduce((a, b) => a + b.sections.length, 0)} chapters and sections.`);
    showLibrary();
  } catch (e) {
    console.error(e);
    err.textContent = 'Could not read that file: ' + (e.message || e);
    $('#drop').hidden = false;
  } finally { prog.hidden = true; fill.style.width = '0'; }
}

// ———————————————————————————————— covers
function coverArt(i) {
  const svg = {
    0: `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0a24f"/><stop offset=".55" stop-color="#9b3a1d"/><stop offset="1" stop-color="#2a0f09"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><circle cx="142" cy="92" r="34" fill="#ffd9a0" opacity=".85"/><path d="M0 210 C50 180 90 230 140 200 S190 180 200 190 V300 H0Z" fill="#3a1309"/><path d="M0 245 C60 225 110 270 200 235 V300 H0Z" fill="#1d0905"/>`,
    1: `<defs><radialGradient id="g" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#6b1d3a"/><stop offset="1" stop-color="#12060f"/></radialGradient></defs><rect width="200" height="300" fill="url(#g)"/><circle cx="100" cy="140" r="52" fill="none" stroke="#e0b464" stroke-width="2" opacity=".8"/><circle cx="100" cy="140" r="38" fill="none" stroke="#e0b464" stroke-width=".8" stroke-dasharray="2 5" opacity=".7"/><path d="M0 250 C70 235 130 262 200 245 V300 H0Z" fill="#0a0408"/>`,
    2: `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3440"/><stop offset="1" stop-color="#061015"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><circle cx="72" cy="112" r="22" fill="#d7e6e2" opacity=".9"/><circle cx="128" cy="96" r="13" fill="#d7e6e2" opacity=".75"/><path d="M0 230 C40 205 90 240 130 220 S180 210 200 220 V300 H0Z" fill="#081a20"/><path d="M0 262 C70 245 120 275 200 255 V300 H0Z" fill="#040b0e"/>`,
    3: `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4a253"/><stop offset="1" stop-color="#5b3712"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/>${[0, 1, 2, 3, 4, 5, 6].map(k => `<ellipse cx="100" cy="${118 + k * 22}" rx="${70 - k * 5}" ry="9" fill="none" stroke="#3a220a" stroke-width="2.2" opacity="${0.7 - k * 0.07}"/>`).join('')}<circle cx="100" cy="100" r="26" fill="#2a1806" opacity=".85"/>`,
    4: `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3420"/><stop offset="1" stop-color="#1a110d"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><path d="M30 40 L120 170 L95 175 L170 290" fill="none" stroke="#e7c9a5" stroke-width="1.4" opacity=".55"/><path d="M160 30 L80 150 L105 158 L40 280" fill="none" stroke="#e7c9a5" stroke-width=".8" opacity=".35"/><circle cx="100" cy="150" r="30" fill="none" stroke="#e7c9a5" stroke-width="1" opacity=".4"/>`,
    5: `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b5a44"/><stop offset=".6" stop-color="#7f8a52"/><stop offset="1" stop-color="#c8a25a"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><circle cx="100" cy="128" r="44" fill="none" stroke="#f1e3c0" stroke-width="1.5" opacity=".7"/><path d="M56 128 A44 44 0 0 0 144 128 Z" fill="#d8b46a" opacity=".55"/><path d="M0 240 C60 222 120 252 200 232 V300 H0Z" fill="#8a6a2e" opacity=".8"/>`,
  }[i % 6];
  const id = 'cv' + i + '-' + (coverArt.n = (coverArt.n || 0) + 1);
  return `<svg class="art" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice">${svg.replace(/id="g"/g, `id="${id}"`).replace(/url\(#g\)/g, `url(#${id})`)}</svg>`;
}
// The real covers, read from the reader's own PDF and kept only on this device.
let COVERS = [];
async function loadCovers() {
  if (COVERS.length) return;
  let blobs = await db.get('files', 'covers');
  if (!blobs) {
    const doc = await getPdf(); if (!doc) return;
    const outline = (await doc.getOutline()) || []; blobs = [];
    for (const bk of LIB.books) {
      let blob = null;
      try {
        const top = outline.find(o => o.title.replace(/\s+/g, ' ').trim() === bk.title && o.items?.length);
        const dest = typeof top.dest === 'string' ? await doc.getDestination(top.dest) : top.dest;
        const c = await pageImage((await doc.getPageIndex(dest[0])) + 1);
        const r = c.width / c.height;
        if (c.width >= 200 && r > 0.48 && r < 0.8) blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.92));
      } catch {}
      blobs.push(blob);
    }
    await db.set('files', 'covers', blobs);
  }
  COVERS = blobs.map(b => b && URL.createObjectURL(b));
  if (COVERS.some(Boolean) && !$('#view-library').hidden) showLibrary(true);
}
function coverHTML(i, title) {
  if (COVERS[i]) return `<div class="cover real"><img src="${COVERS[i]}" alt="${esc(title)}"></div>`;
  const t = title.replace(/^Dune Saga.*$/, 'Dune');
  const longest = Math.max(...t.split(/\s+/).map(w => w.length));
  const fs = longest > 11 ? 14 : longest > 8 ? 16 : 19;
  return `<div class="cover" style="--ts:${fs}px">${coverArt(i)}<span class="n">BOOK ${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'][i] || i + 1}</span><span class="t">${esc(t)}</span><span class="a">Frank Herbert</span></div>`;
}

// ———————————————————————————————— library
function bookProgress(b) {
  const p = store.get('posByBook', {})[b];
  if (!p) return 0;
  return p.done ? 1 : bookFrac(p);
}

function showLibrary(refresh) {
  if (!refresh) { show('view-library'); stopSpeaking(); setTimeout(() => loadCovers().catch(() => {}), 60); }
  const pos = store.get('pos');
  const cont = $('#continue');
  if (pos && LIB.books[pos.b]) {
    const bk = LIB.books[pos.b], sec = bk.sections[pos.s];
    const blk = sec?.blocks.slice(pos.i).find(x => x.t === 'p');
    const st = statsSummary();
    cont.innerHTML = `<div class="cont-card"><div class="mini-cover">${coverHTML(pos.b, bk.title)}</div>
      <div><div class="k">Continue reading</div><h2>${esc(bk.title)}</h2><div class="muted">${esc(secLabel(pos.b, pos.s))} · ${Math.round(bookProgress(pos.b) * 100)}% through</div>
      ${blk ? `<p class="snip">“${esc(blk.text.slice(0, 220))}…”</p>` : ''}
      <div class="stat-row"><span>Today: ${fmtMin(st.todaySecs)}</span><span>Streak: ${st.streak} day${st.streak === 1 ? '' : 's'}</span><span>Total: ${fmtHours(st.total)}</span></div></div>
      <button class="chip primary go">Read</button></div>`;
    $('.go', cont).onclick = () => openReader(pos.b, pos.s, pos);
    $('.mini-cover', cont).onclick = () => openReader(pos.b, pos.s, pos);
  } else {
    cont.innerHTML = `<div class="cont-card"><div class="mini-cover">${coverHTML(0, LIB.books[0].title)}</div><div><div class="k">Begin</div><h2>${esc(LIB.books[0].title)}</h2><div class="muted">Your journey to Arrakis starts here.</div></div><button class="chip primary go">Start reading</button></div>`;
    $('.go', cont).onclick = $('.mini-cover', cont).onclick = () => openBook(0);
  }
  $('#shelf').innerHTML = LIB.books.map((b, i) => {
    const p = bookProgress(i);
    return `<button class="book" data-b="${i}">${coverHTML(i, b.title)}<div class="pbar"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
      <div class="meta"><span>${p >= 0.995 ? 'Finished' : p > 0 ? Math.round(p * 100) + '%' : 'Unread'}</span><span>${Math.round(BOOKMETA[i].story / (statsSummary().wpm || 240) / 60)} hours</span></div></button>`;
  }).join('');
  $$('#shelf .book').forEach(el => el.onclick = () => openBook(+el.dataset.b));
  // Epigraph of the day — only from what you've already read.
  const pool = [];
  const cur = store.get('pos');
  LIB.books.forEach((b, bi) => b.sections.forEach((s, si) => {
    if (cur && (bi > cur.b || (bi === cur.b && si > cur.s))) return;
    if (!cur && (bi > 0 || si > 2)) return;
    s.blocks.forEach((x, i) => { if (x.t === 'epi' && x.text.length < 420 && s.blocks[i + 1]?.t === 'attr') pool.push([x.text, s.blocks[i + 1].text]); });
  }));
  if (pool.length) {
    const d = new Date(); const pick = pool[(d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % pool.length];
    $('#lib-epigraph').innerHTML = `${esc(pick[0])}<cite>${esc(pick[1])}</cite>`;
  }
}

function openBook(b) {
  const p = store.get('posByBook', {})[b];
  if (p) return openReader(b, p.s, p);
  const first = LIB.books[b].sections.findIndex(s => s.kind === 'chapter' || s.kind === 'part');
  openReader(b, Math.max(0, first), null);
}

function secLabel(b, s) {
  const sec = LIB.books[b].sections[s];
  if (!sec) return '';
  // Show the Part ("Book One: Dune") a chapter sits in, for Dune.
  return sec.title.replace(/^Chapter 0?/, 'Chapter ');
}
function partOf(b, s) {
  for (let k = s; k >= 0; k--) if (LIB.books[b].sections[k].kind === 'part') return LIB.books[b].sections[k].title;
  return '';
}

// ———————————————————————————————— reader
const R = { b: 0, s: 0, page: 0, pages: 1, stride: 0, gap: 40, blocks: [], ready: false };

function openReader(b, s, anchor, jumped) {
  if (jumped) R.back = store.get('pos') || null; else { R.back = null; }
  R.jumped = !!jumped; R.turns = 0;
  if (!(history.state && history.state.view === 'reader')) navPush({ view: 'reader' });
  show('view-reader');
  document.body.classList.add('immersive');
  renderSection(b, s, anchor);
  requestWake();
}

/** Go somewhere else in the books on purpose, and offer the way back. */
function jumpTo(b, s, anchor, opts) {
  savePos();
  // Stepping to the neighbouring chapter is just reading on, not a detour.
  if (!R.jumped && b === R.b && Math.abs(s - R.s) <= 1 && LIB.books[b].sections[s].kind !== 'extra') return renderSection(b, s, anchor, opts);
  if (!R.back) R.back = store.get('pos') || null;
  R.jumped = true; R.turns = 0;
  renderSection(b, s, anchor, opts);
}
function countTurn(n = 1) {
  if (!R.jumped || LIB.books[R.b].sections[R.s].kind === 'extra') return;
  R.turns += n;
  if (R.turns >= 5) { R.jumped = false; R.back = null; updateReturn(); }
}
function updateReturn() {
  const el = $('#r-return'), p = R.back;
  const away = p && R.jumped && !(p.b === R.b && p.s === R.s && (S().mode === 'scroll' || pageOfAnchor(p.i, p.o) === R.page));
  el.hidden = !away;
  if (away) $('span', el).textContent = `Back to ${p.b !== R.b ? (SHORT[p.b] || LIB.books[p.b].title) + ', ' : ''}${secLabel(p.b, p.s)}`;
}

function blockRanges(b, s, i, text, lexSeen) {
  const ranges = [];
  for (const h of store.get('highlights', [])) {
    if (h.b !== b || h.s !== s) continue;
    for (const g of h.segs) if (g.i === i) ranges.push({ a: g.a, z: g.z, open: `<mark class="c-${h.color}${h.note ? ' has-note' : ''}" data-h="${h.id}">`, close: '</mark>' });
  }
  if (S().lex && LEXRE && lexSeen) {
    const stage = spoilerStage();
    LEXRE.lastIndex = 0; let m;
    while ((m = LEXRE.exec(text))) {
      const key = m[1].toLowerCase().replace(/'/g, '’');
      const e = GLOSS.get(key);
      if (!e || e.at > stage || lexSeen.has(e.term)) continue;
      const a = m.index, z = a + m[1].length;
      if (ranges.some(r => r.a < z && a < r.z)) continue;
      lexSeen.add(e.term);
      ranges.push({ a, z, open: `<span class="lex" data-term="${esc(key)}">`, close: '</span>' });
    }
  }
  return ranges.sort((x, y) => x.a - y.a);
}

function renderText(text, ranges, drop) {
  let out = '', pos = 0;
  const emit = (from, to) => {
    if (to <= from) return '';
    let seg = text.slice(from, to), html = '';
    if (drop && from === 0) { html = `<span class="dc">${esc(seg[0])}</span>`; seg = seg.slice(1); }
    return html + esc(seg);
  };
  for (const r of ranges) {
    const a = Math.max(r.a, pos), z = Math.min(r.z, text.length);
    if (z <= a) continue;
    out += emit(pos, a);
    out += r.open + emit(a, z) + r.close;
    pos = z;
  }
  return out + emit(pos, text.length);
}

function sectionHTML(b, s) {
  const bk = LIB.books[b], sec = bk.sections[s];
  if (sec.kind === 'part') {
    const [k, t] = sec.title.split(/:\s*/);
    return `<section class="part" data-i="0"><div class="kicker">${esc(k)}</div><h2>${esc(t || '')}</h2><span class="orn"></span><button class="chip" data-next>Begin</button></section>`;
  }
  const part = partOf(b, s);
  let html = `<header class="sec-head"><div class="kicker">${esc(bk.title)}${part && sec.kind === 'chapter' ? ' · ' + esc(part.split(':')[0]) : ''}</div><h2>${esc(secLabel(b, s))}</h2><span class="orn"></span></header>`;
  const lexSeen = new Set();
  let first = true;
  sec.blocks.forEach((x, i) => {
    if (x.t === 'p') {
      const r = blockRanges(b, s, i, x.text, lexSeen);
      html += `<p data-i="${i}"${first ? ' class="first"' : ''}>${renderText(x.text, r, !!x.drop)}</p>`; first = false;
    } else if (x.t === 'epi') html += `<p class="epi" data-i="${i}">${renderText(x.text, blockRanges(b, s, i, x.text, null))}</p>`;
    else if (x.t === 'attr') html += `<p class="attr" data-i="${i}">${renderText(x.text, blockRanges(b, s, i, x.text, null))}</p>`;
    else if (x.t === 'h') { if (!x.heading) html += `<h3 data-i="${i}">${esc(x.text)}</h3>`; }
    else if (x.t === 'sep') html += `<div class="sep" data-i="${i}" aria-hidden="true">· · ·</div>`;
    else if (x.t === 'term') html += `<p class="term" data-i="${i}"><b>${esc(x.term)}</b>: ${renderText(x.text, blockRanges(b, s, i, x.text, null))}</p>`;
    else if (x.t === 'img') html += `<figure class="pdfimg" data-i="${i}" data-page="${x.page}"><canvas></canvas></figure>`;
  });
  const nx = nextSec(b, s);
  html += `<div class="end">${nx ? `<div class="muted small">End of ${esc(secLabel(b, s))}</div><button class="chip primary" data-next>Next: ${esc(nx.b !== b ? LIB.books[nx.b].title : secLabel(nx.b, nx.s))} →</button>` : `<div class="muted">The end of the saga.</div>`}</div>`;
  return html;
}

function nextSec(b, s) {
  if (s + 1 < LIB.books[b].sections.length) return { b, s: s + 1 };
  if (b + 1 < LIB.books.length) { const f = LIB.books[b + 1].sections.findIndex(x => x.kind !== 'extra' || /intro/i.test(x.title)); return { b: b + 1, s: Math.max(0, f) }; }
  return null;
}
function prevSec(b, s) {
  if (s > 0) return { b, s: s - 1 };
  if (b > 0) return { b: b - 1, s: LIB.books[b - 1].sections.length - 1 };
  return null;
}

function renderSection(b, s, anchor, opts = {}) {
  stopSpeakingIfMoving(b, s);
  R.b = b; R.s = s; R.ready = false;
  const flow = $('#flow');
  flow.classList.remove('anim');
  flow.innerHTML = sectionHTML(b, s);
  flow.style.transform = '';
  if (S().mode === 'scroll') $('#viewport').scrollTop = 0;
  $('[data-next]', flow)?.addEventListener('click', () => goNextSection());
  drawImages(flow);
  const bk = LIB.books[b];
  $('.r-book').textContent = bk.title;
  $('.r-sec').textContent = secLabel(b, s);
  layout();
  if (anchor === 'end') goTo(R.pages - 1);
  else if (anchor && anchor.i != null) gotoAnchor(anchor);
  else goTo(0);
  R.y = $('#viewport').scrollTop; R.ready = true;
  if (opts.flash != null) flashBlock(opts.flash);
  savePos();
  if ($('#panel-toc').hidden === false) renderTOC();
}

function layout() {
  const s = S(), vp = $('#viewport'), flow = $('#flow');
  $('#view-reader').classList.toggle('solo', LIB.books[R.b].sections[R.s].blocks.every(x => x.t === 'img'));
  if (s.mode === 'scroll') { R.pages = 1; flow.style.columns = ''; updateMeta(); return; }
  const single = Math.round(Math.min(s.width * 0.85 * s.size, 980)); // the "Width" setting is the line length in ems
  const sec = LIB.books[R.b].sections[R.s], solo = sec.kind === 'part' || sec.blocks.every(x => x.t === 'img');
  const spread = !solo && s.spread && innerWidth >= single * 2 + 140 && innerHeight > 500;
  R.gap = spread ? 70 : 48;
  const pagew = spread ? single * 2 + R.gap : solo && sec.kind !== 'part' ? 1100 : single;
  document.documentElement.style.setProperty('--pagew', pagew + 'px');
  document.documentElement.style.setProperty('--cols', spread ? 2 : 1);
  document.documentElement.style.setProperty('--gap', R.gap + 'px');
  const W = vp.clientWidth;
  R.stride = W + R.gap;
  R.pages = Math.max(1, Math.round((flow.scrollWidth + R.gap) / R.stride));
  updateMeta();
}

function goTo(p, animate = false) {
  const flow = $('#flow');
  if (S().mode === 'scroll') return;
  R.page = clamp(p, 0, R.pages - 1);
  flow.classList.toggle('anim', animate);
  flow.style.transform = `translateX(${-R.page * R.stride}px)`;
  updateMeta();
}

function next() {
  closePop();
  if (S().mode === 'scroll') { const vp = $('#viewport'); if (vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 4) return goNextSection(); vp.scrollBy({ top: vp.clientHeight * 0.88, behavior: 'smooth' }); return; }
  countTurn();
  if (R.page < R.pages - 1) { goTo(R.page + 1, true); savePosSoon(); }
  else goNextSection();
}
function prev() {
  closePop();
  if (S().mode === 'scroll') { const vp = $('#viewport'); if (vp.scrollTop <= 2) return goPrevSection(); vp.scrollBy({ top: -vp.clientHeight * 0.88, behavior: 'smooth' }); return; }
  if (R.page > 0) { goTo(R.page - 1, true); savePosSoon(); }
  else goPrevSection();
}
function goNextSection() { const n = nextSec(R.b, R.s); if (n) renderSection(n.b, n.s, null); }
function goPrevSection() { const p = prevSec(R.b, R.s); if (p) renderSection(p.b, p.s, S().mode === 'scroll' ? null : 'end'); }

// —— positions
function textPoint(el, off) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n, acc = 0;
  while ((n = w.nextNode())) { if (acc + n.length >= off) return [n, off - acc]; acc += n.length; }
  return null;
}
function textOffset(el, node, off) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n, acc = 0;
  while ((n = w.nextNode())) { if (n === node) return acc + off; acc += n.length; }
  return 0;
}
function anchorRect(i, o) {
  const el = $(`#flow [data-i="${i}"]`);
  if (!el) return null;
  const tp = o ? textPoint(el, o) : null;
  if (tp) { const r = document.createRange(); r.setStart(tp[0], tp[1]); r.setEnd(tp[0], Math.min(tp[0].length, tp[1] + 1)); const rc = r.getClientRects()[0]; if (rc) return rc; }
  return el.getClientRects()[0] || el.getBoundingClientRect();
}
function pageOfAnchor(i, o) {
  const rc = anchorRect(i, o); if (!rc) return 0;
  const fl = $('#flow').getBoundingClientRect();
  return Math.floor((rc.left - fl.left + 2) / R.stride);
}
function gotoAnchor(a) {
  if (S().mode === 'scroll') {
    const rc = anchorRect(a.i, a.o); const vp = $('#viewport');
    if (rc) vp.scrollTop += rc.top - vp.getBoundingClientRect().top - 90;
    return;
  }
  goTo(pageOfAnchor(a.i, a.o));
}
function caretAt(x, y) {
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p && [p.offsetNode, p.offset]; }
  if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); return r && [r.startContainer, r.startOffset]; }
  return null;
}
function currentAnchor() {
  const vp = $('#viewport').getBoundingClientRect();
  const lh = S().size * S().lead;
  const ys = S().mode === 'scroll' ? [vp.top + 100, vp.top + 140, vp.top + 200] : [vp.top + lh * 0.5, vp.top + lh * 1.5, vp.top + lh * 3];
  const flow = $('#flow'), fr = flow.getBoundingClientRect();
  const x0 = S().mode === 'scroll' ? fr.left + parseFloat(getComputedStyle(flow).paddingLeft) : vp.left;
  for (const y of ys) for (const dx of [6, 30, 80]) {
    const c = caretAt(x0 + dx, y);
    if (!c || c[0].nodeType !== 3) continue;
    const el = c[0].parentElement?.closest('#flow [data-i]');
    if (el) return { i: +el.dataset.i, o: textOffset(el, c[0], c[1]) };
  }
  // fallback: first element on the page
  const els = $$('#flow [data-i]');
  if (S().mode === 'scroll') { for (const el of els) if (el.getBoundingClientRect().bottom > vp.top + 60) return { i: +el.dataset.i, o: 0 }; }
  else for (const el of els) if (pageOfEl(el) >= R.page) return { i: +el.dataset.i, o: 0 };
  return { i: 0, o: 0 };
}
function pageOfEl(el) { const rs = el.getClientRects(); const fl = $('#flow').getBoundingClientRect(); const last = rs[rs.length - 1] || el.getBoundingClientRect(); return Math.floor((last.left - fl.left + 2) / R.stride); }

let saveT = null;
function savePosSoon() { clearTimeout(saveT); saveT = setTimeout(savePos, 450); }
function savePos() {
  if (!R.ready || $('#view-reader').hidden) return;
  const a = currentAnchor();
  const pos = { b: R.b, s: R.s, i: a.i, o: a.o, t: Date.now() };
  R.pos = pos;
  const extra = LIB.books[R.b].sections[R.s].kind === 'extra';
  const vp = $('#viewport');
  const atEnd = S().mode === 'pages' ? R.page >= R.pages - 1 : vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 40;
  if ((R.s === BOOKMETA[R.b].last && atEnd) || (extra && !R.jumped && R.s > BOOKMETA[R.b].last)) pos.done = true;
  // Peeking at the map or an appendix must not replace the page you were reading.
  if (!(extra && R.jumped)) {
    if (!R.jumped) countWords(store.get('pos'), pos);
    store.set('pos', pos);
    store.set('posByBook', { ...store.get('posByBook', {}), [R.b]: pos });
  }
  // The spoiler shield follows what you have read, not where you have looked.
  if (!extra && !R.jumped) {
    const frac = pos.done ? 1 : bookFrac(pos), f = store.get('furthest', { b: 0, frac: 0 });
    if (R.b > f.b || (R.b === f.b && frac > f.frac)) store.set('furthest', { b: R.b, frac });
  }
  updateMeta(); updateRibbon(); updateReturn();
}
const wordAt = p => BOOKMETA[p.b].secStart[p.s] + (LIB.books[p.b].sections[p.s]?.cum[p.i] || 0);
const bookFrac = p => clamp(wordAt(p) / Math.max(1, BOOKMETA[p.b].story), 0, 1);

function updateMeta() {
  if (!LIB) return;
  const sec = LIB.books[R.b].sections[R.s];
  const here = R.pos && R.pos.b === R.b && R.pos.s === R.s ? R.pos : { b: R.b, s: R.s, i: 0 };
  const frac = bookFrac(here);
  const wpm = statsSummary().wpm || 240;
  let left = '';
  if (S().mode === 'pages') {
    const remainPages = R.pages - 1 - R.page;
    const wordsLeft = sec.words * (remainPages / Math.max(1, R.pages));
    left = `${R.page + 1} / ${R.pages}`;
    const mins = Math.ceil(wordsLeft / wpm);
    $('#mini-meta').textContent = `${left}  ·  ${remainPages ? mins + ' min left in chapter' : 'last page of chapter'}`;
    $('#r-right').textContent = `${Math.round(frac * 100)}% · ${remainPages ? mins + ' min left' : 'chapter end'}`;
  } else {
    $('#mini-meta').textContent = `${Math.round(frac * 100)}%`;
    $('#r-right').textContent = `${Math.round(frac * 100)}% of book`;
  }
  if (sec.kind !== 'chapter') { // title pages, map, appendices: no "time left in chapter"
    $('#mini-meta').textContent = R.pages > 1 ? left : '';
    $('#r-right').textContent = sec.kind === 'extra' ? '' : `${Math.round(frac * 100)}%`;
  }
  $('#r-left').textContent = S().mode === 'pages' && R.pages > 1 ? `Page ${left}` : secLabel(R.b, R.s);
  $('#r-scrub').value = Math.round(wordAt(here) / Math.max(1, BOOKMETA[R.b].words) * 1000);
  $('#r-scrub').style.setProperty('--p', $('#r-scrub').value / 10 + '%');
}

function updateRibbon() {
  const bms = store.get('bookmarks', []).filter(x => x.b === R.b && x.s === R.s);
  let on = false;
  if (bms.length) {
    if (S().mode === 'pages') on = bms.some(x => pageOfAnchor(x.i, x.o) === R.page);
    else { const a = currentAnchor(); on = bms.some(x => Math.abs(x.i - a.i) <= 2); }
  }
  $('#ribbon').hidden = !on; $('#r-bookmark').classList.toggle('on', on);
}

function flashBlock(i) {
  const el = $(`#flow [data-i="${i}"]`); if (!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

// —— images from the PDF (e.g. the map)
let pdfDoc = null;
async function getPdf() {
  if (pdfDoc) return pdfDoc;
  const blob = await db.get('files', 'pdf'); if (!blob) return null;
  const lib = await pdfjs();
  pdfDoc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), verbosity: 0 }).promise;
  return pdfDoc;
}
async function renderPdfPage(canvas, pageNo, cssWidth) {
  const doc = await getPdf(); if (!doc) return;
  const page = await doc.getPage(pageNo);
  const vp1 = page.getViewport({ scale: 1 });
  const scale = (cssWidth / vp1.width) * (devicePixelRatio || 1);
  const vp = page.getViewport({ scale });
  canvas.width = vp.width; canvas.height = vp.height; canvas.style.width = cssWidth + 'px';
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
}
/** The biggest picture on a PDF page, at its own resolution. */
async function pageImage(pageNo) {
  const doc = await getPdf(), lib = await pdfjs(), page = await doc.getPage(pageNo);
  const ops = await page.getOperatorList(); let best = null;
  for (let k = 0; k < ops.fnArray.length; k++) {
    if (ops.fnArray[k] !== lib.OPS.paintImageXObject) continue;
    const id = ops.argsArray[k][0];
    const im = await new Promise(res => (id.startsWith('g_') ? page.commonObjs : page.objs).get(id, res));
    if (im && (!best || im.width * im.height > best.width * best.height)) best = im;
  }
  if (!best) throw new Error('No picture on this page');
  const c = document.createElement('canvas'); c.width = best.width; c.height = best.height;
  const g = c.getContext('2d');
  if (best.bitmap) g.drawImage(best.bitmap, 0, 0);
  else {
    const out = g.createImageData(best.width, best.height), px = best.width * best.height, n = best.data.length / px;
    if (n !== 3 && n !== 4) { await renderPdfPage(c, pageNo, 900); return c; }
    for (let k = 0; k < px; k++) { for (let q = 0; q < 3; q++) out.data[k * 4 + q] = best.data[k * n + q]; out.data[k * 4 + 3] = 255; }
    g.putImageData(out, 0, 0);
  }
  return c;
}
let mapP = null, mapTheme = null;
function findMap() {
  for (let b = 0; b < LIB.books.length; b++) for (let s = 0; s < LIB.books[b].sections.length; s++) {
    const sec = LIB.books[b].sections[s], im = /^map/i.test(sec.title) && sec.blocks.find(x => x.t === 'img');
    if (im) return { b, s, page: im.page };
  }
  return null;
}
function getMap() {
  if (!mapP || mapTheme !== S().theme) { mapTheme = S().theme; mapP = pageImage(findMap().page).then(buildMap); mapP.catch(() => { mapP = null; }); }
  return mapP;
}
function drawImages(root) {
  $$('figure.pdfimg', root).forEach(async f => {
    if (+f.dataset.page === findMap()?.page) {
      f.classList.add('mapfig'); f.innerHTML = '<div class="loading">Unrolling the map…</div>';
      try { f.innerHTML = (await getMap()).svg + '<button class="chip" data-bigmap>Open the map to zoom</button>'; } catch { f.innerHTML = '<div class="empty">The map could not be read from this PDF.</div>'; }
    } else await renderPdfPage($('canvas', f), +f.dataset.page, Math.min(f.clientWidth || 600, 900));
    if (f.isConnected && root.id === 'flow') { layout(); goTo(R.page); }
  });
}

// ———————————————————————————————— reader input
function wireReader() {
  $('#r-back').onclick = goLibrary;
  $('#r-float-back').onclick = goLibrary;
  $('#r-title').onclick = () => openPanel('toc');
  $$('[data-panel]').forEach(b => b.onclick = () => openPanel(b.dataset.panel));
  $('#r-bookmark').onclick = toggleBookmark;
  $('#r-listen').onclick = () => speaking ? stopSpeaking() : startSpeaking();
  const scrubTarget = v => {
    const m = BOOKMETA[R.b], w = (v / 1000) * m.words;
    let s = 0; while (s + 1 < m.secStart.length && m.secStart[s + 1] <= w) s++;
    const sec = LIB.books[R.b].sections[s]; let i = 0;
    while (i + 1 < sec.cum.length && m.secStart[s] + sec.cum[i + 1] <= w) i++;
    return { s, i };
  };
  $('#r-scrub').oninput = e => { e.target.style.setProperty('--p', e.target.value / 10 + '%'); $('#r-left').textContent = secLabel(R.b, scrubTarget(+e.target.value).s); };
  $('#r-scrub').onchange = e => { const t = scrubTarget(+e.target.value); jumpTo(R.b, t.s, { i: t.i, o: 0 }); e.target.blur(); };
  $('#r-prevch').onclick = () => { const p = prevSec(R.b, R.s); if (p) jumpTo(p.b, p.s, null); };
  $('#r-nextch').onclick = () => { const n = nextSec(R.b, R.s); if (n) jumpTo(n.b, n.s, null); };
  $('#r-return').onclick = () => { const p = R.back; if (!p) return; R.back = null; R.jumped = false; renderSection(p.b, p.s, p); updateReturn(); };
  const stage = $('#stage');
  stage.addEventListener('click', e => {
    if (e.target.closest('mark[data-h]')) return openHighlightPop(e.target.closest('mark[data-h]'));
    if (e.target.closest('.lex')) return showLookup(e.target.closest('.lex').dataset.term, e.target.closest('.lex').getBoundingClientRect());
    if (e.target.closest('[data-bigmap], .mapfig svg')) { codexTab = 'map'; return openPanel('codex'); }
    if (e.target.closest('button, a, .turn')) return;
    if (!getSelection().isCollapsed) return;
    if (!$('#pop').hidden || !$('#lookup').hidden) return closePop();
    // tap zones in page mode: left 25% back, right 25% forward, middle toggles the bars
    const x = e.clientX / innerWidth;
    if (S().mode === 'pages' && x < 0.25) return prev();
    if (S().mode === 'pages' && x > 0.75) return next();
    document.body.classList.toggle('immersive');
  });
  let tx = 0, ty = 0, tt = 0;
  stage.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (S().mode !== 'pages' || !getSelection().isCollapsed) return;
    const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - tt < 700) { dx < 0 ? next() : prev(); }
  }, { passive: true });
  let wheelT = 0;
  stage.addEventListener('wheel', e => {
    if (S().mode !== 'pages') return;
    e.preventDefault();
    if (Date.now() - wheelT < 350 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 12) return;
    wheelT = Date.now(); (e.deltaY || e.deltaX) > 0 ? next() : prev();
  }, { passive: false });
  $('#viewport').addEventListener('scroll', () => { if (S().mode !== 'scroll') return; const y = $('#viewport').scrollTop; if (y > (R.y || 0)) countTurn((y - R.y) / innerHeight); R.y = y; savePosSoon(); }, { passive: true });
  document.addEventListener('selectionchange', () => { clearTimeout(R.selT); R.selT = setTimeout(onSelection, 250); });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayoutKeep, 200); });
}

function relayoutKeep() {
  if ($('#view-reader').hidden || !R.ready) return;
  const a = currentAnchor(); layout(); gotoAnchor(a); updateRibbon();
}

addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const reader = !$('#view-reader').hidden;
  const k = e.key;
  if (k === 'Escape') { if (!$('#pop').hidden || !$('#lookup').hidden) return closePop(); if (anyPanelOpen()) return closePanels(); if (reader) return goLibrary(); return; }
  if (!reader) return;
  if (anyPanelOpen()) return;
  if (['ArrowRight', 'PageDown', ' '].includes(k) && !(k === ' ' && e.shiftKey)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp'].includes(k) || (k === ' ' && e.shiftKey)) { e.preventDefault(); prev(); }
  else if (k === 't') openPanel('toc'); else if (k === '/') { e.preventDefault(); openPanel('search'); }
  else if (k === 'n') openPanel('notes'); else if (k === 'b') toggleBookmark();
  else if (k === 's') openPanel('type'); else if (k === 'm') openPanel('sound'); else if (k === 'c') openPanel('codex');
  else if (k === 'l') speaking ? stopSpeaking() : startSpeaking();
  else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
});

// ———————————————————————————————— selection, highlights, notes
let selInfo = null;
function rangeToSegs(range) {
  const sEl = range.startContainer.parentElement?.closest('#flow [data-i]');
  const eEl = range.endContainer.parentElement?.closest('#flow [data-i]') || (range.endContainer.nodeType === 1 && range.endContainer.closest?.('#flow [data-i]'));
  if (!sEl || !eEl) return null;
  const si = +sEl.dataset.i, ei = +eEl.dataset.i;
  const a0 = textOffset(sEl, range.startContainer, range.startOffset);
  const z0 = range.endContainer.nodeType === 3 ? textOffset(eEl, range.endContainer, range.endOffset) : eEl.textContent.length;
  const segs = [];
  const blocks = LIB.books[R.b].sections[R.s].blocks;
  for (let i = si; i <= ei; i++) {
    const el = $(`#flow [data-i="${i}"]`); if (!el || !blocks[i]?.text) continue;
    const len = el.textContent.length - (blocks[i].t === 'term' ? blocks[i].term.length + 2 : 0);
    const shift = blocks[i].t === 'term' ? blocks[i].term.length + 2 : 0;
    let a = i === si ? a0 - shift : 0, z = i === ei ? z0 - shift : len;
    a = clamp(a, 0, len); z = clamp(z, 0, len);
    if (z > a) segs.push({ i, a, z });
  }
  return segs.length ? segs : null;
}

function onSelection() {
  if ($('#view-reader').hidden) return;
  const sel = getSelection();
  if (sel.isCollapsed || !sel.rangeCount) { if (selInfo) { selInfo = null; if (!$('#pop').dataset.h) closePop(); } return; }
  const range = sel.getRangeAt(0);
  if (!$('#flow').contains(range.commonAncestorContainer)) return;
  const segs = rangeToSegs(range); if (!segs) return;
  selInfo = { segs, text: sel.toString().trim() };
  showPop(range.getBoundingClientRect(), null);
}

function showPop(rect, h) {
  const pop = $('#pop');
  pop.dataset.h = h ? h.id : '';
  $('.pop-colors', pop).innerHTML = COLORS.map(([c, hex]) => `<button data-c="${c}" style="background:${hex}" class="${h && h.color === c ? 'on' : ''}" aria-label="Highlight ${c}"></button>`).join('');
  $('[data-act=delete]', pop).hidden = !h;
  $('[data-act=lookup]', pop).hidden = !!h;
  $('[data-act=note]', pop).textContent = h && h.note ? 'Edit note' : 'Note';
  pop.hidden = false;
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  const touch = matchMedia('(pointer: coarse)').matches && !h;
  let top = touch ? rect.bottom + 34 : rect.top - ph - 10;
  if (touch && top + ph > innerHeight - 8) top = Math.max(8, rect.top - ph - 64);
  if (top < 60 && !touch) top = rect.bottom + 12;
  pop.style.top = clamp(top, 8, innerHeight - ph - 8) + 'px';
  pop.style.left = clamp(rect.left + rect.width / 2 - pw / 2, 8, innerWidth - pw - 8) + 'px';
}
function closePop() { $('#pop').hidden = true; $('#pop').dataset.h = ''; $('#lookup').hidden = true; }

function openHighlightPop(mark) {
  const h = store.get('highlights', []).find(x => x.id === mark.dataset.h); if (!h) return;
  selInfo = null;
  showPop(mark.getBoundingClientRect(), h);
}

function saveHighlights(list) { store.set('highlights', list); }
function addHighlight(color, note = '') {
  if (!selInfo) return null;
  const h = { id: uid(), b: R.b, s: R.s, segs: selInfo.segs, color, note, text: selInfo.text.slice(0, 2000), at: Date.now() };
  saveHighlights([...store.get('highlights', []), h]);
  getSelection().removeAllRanges(); selInfo = null;
  rerenderKeep();
  return h;
}
function rerenderKeep() { const a = currentAnchor(); renderSection(R.b, R.s, a); }

function wirePop() {
  $('#pop').addEventListener('mousedown', e => e.preventDefault());
  $('#pop').addEventListener('click', async e => {
    const btn = e.target.closest('button'); if (!btn) return;
    const hid = $('#pop').dataset.h;
    const list = store.get('highlights', []);
    const h = hid && list.find(x => x.id === hid);
    if (btn.dataset.c) {
      if (h) { h.color = btn.dataset.c; saveHighlights([...list]); rerenderKeep(); }
      else addHighlight(btn.dataset.c);
      closePop(); return;
    }
    const act = btn.dataset.act;
    if (act === 'note') {
      const target = h || addHighlight('spice');
      closePop();
      if (target) editNote(target.id);
    } else if (act === 'delete' && h) { saveHighlights(list.filter(x => x.id !== h.id)); closePop(); rerenderKeep(); toast('Highlight removed'); }
    else if (act === 'copy') { const t = h ? h.text : selInfo?.text; if (t) { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copy failed'); } } closePop(); }
    else if (act === 'lookup') { const r = getSelection().rangeCount ? getSelection().getRangeAt(0).getBoundingClientRect() : null; const t = selInfo?.text; closePop(); if (t) showLookup(t, r); }
    else if (act === 'speak') { const seg = h ? h.segs[0] : selInfo?.segs[0]; closePop(); getSelection().removeAllRanges(); if (seg) startSpeaking({ i: seg.i, o: seg.a }); }
  });
}

function showLookup(word, rect) {
  const box = $('#lookup');
  const e = lookupTerm(word);
  box.innerHTML = e ? `<b>${esc(e.term)}</b>${esc(e.text)}${e.src ? `<small>${esc(e.src)}</small>` : ''}`
    : `<b>${esc(word.slice(0, 40))}</b>Not in the lexicon. <button class="link" id="lk-search">Search the books for it</button>`;
  box.hidden = false;
  const bw = box.offsetWidth, bh = box.offsetHeight;
  const r = rect || { left: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2, width: 0 };
  let top = r.bottom + 10; if (top + bh > innerHeight - 10) top = r.top - bh - 10;
  box.style.top = clamp(top, 10, innerHeight - bh - 10) + 'px';
  box.style.left = clamp(r.left + r.width / 2 - bw / 2, 10, innerWidth - bw - 10) + 'px';
  $('#lk-search')?.addEventListener('click', () => { closePop(); openPanel('search'); $('#search-q').value = word.slice(0, 60); runSearch(); });
}

function editNote(id) {
  const dlg = $('#note-dlg');
  const list = store.get('highlights', []);
  const h = list.find(x => x.id === id); if (!h) return;
  $('#note-quote').textContent = h.text;
  $('#note-text').value = h.note || '';
  dlg.returnValue = '';
  dlg.onclose = () => {
    if (dlg.returnValue !== 'save') return;
    const l2 = store.get('highlights', []); const x = l2.find(y => y.id === id); if (!x) return;
    x.note = $('#note-text').value.trim(); saveHighlights([...l2]);
    if (!$('#view-reader').hidden && x.b === R.b && x.s === R.s) rerenderKeep();
    if (!$('#panel-notes').hidden) renderNotes();
    toast('Note saved');
  };
  dlg.showModal();
  setTimeout(() => $('#note-text').focus(), 50);
}

function toggleBookmark() {
  const a = currentAnchor();
  const list = store.get('bookmarks', []);
  const here = list.filter(x => x.b === R.b && x.s === R.s && (S().mode === 'pages' ? pageOfAnchor(x.i, x.o) === R.page : Math.abs(x.i - a.i) <= 2));
  if (here.length) { store.set('bookmarks', list.filter(x => !here.includes(x))); toast('Bookmark removed'); }
  else {
    const blk = LIB.books[R.b].sections[R.s].blocks[a.i];
    store.set('bookmarks', [...list, { id: uid(), b: R.b, s: R.s, i: a.i, o: a.o, text: (blk?.text || '').slice(a.o, a.o + 140), at: Date.now() }]);
    toast('Page bookmarked');
  }
  updateRibbon();
}

// ———————————————————————————————— panels
const PANELS = ['toc', 'search', 'notes', 'type', 'sound', 'codex', 'stats', 'prefs'];
// Close a panel because we're navigating somewhere else: drop its history step without going back.
function leavePanel() { if (history.state && history.state.panel) { const { panel, ...rest } = history.state; navReplace(Object.keys(rest).length ? rest : null); } hidePanels(); }
function anyPanelOpen() { return PANELS.some(p => !$('#panel-' + p).hidden) || $('#note-dlg').open; }
function hidePanels() { PANELS.forEach(p => $('#panel-' + p).hidden = true); $('#scrim').hidden = true; closePop(); }
function closePanels() {
  const had = anyPanelOpen();
  if (had && history.state && history.state.panel) history.back(); // popstate hides them
  else hidePanels();
}
function openPanel(name) {
  if (name === 'notes-all') { $('#notes-scope').value = 'all'; name = 'notes'; }
  const el = $('#panel-' + name);
  const wasOpen = !el.hidden;
  if (wasOpen) return closePanels();
  const switching = anyPanelOpen();
  hidePanels();
  el.hidden = false;
  const st = { ...(history.state || {}), panel: name };
  switching && history.state && history.state.panel ? navReplace(st) : navPush(st);
  if (el.classList.contains('panel')) $('#scrim').hidden = false;
  ({ toc: renderTOC, search: () => { $('#search-q').focus(); }, notes: renderNotes, type: renderType, sound: renderSound, codex: renderCodex, stats: renderStats, prefs: renderPrefs }[name] || (() => {}))();
}

function wirePanels() {
  $('#scrim').onclick = closePanels;
  $$('.panel .close, .overlay .close').forEach(b => b.onclick = closePanels);
  $$('[data-open]').forEach(b => b.onclick = () => openPanel(b.dataset.open));
}

// —— TOC
let tocBook = null;
function renderTOC() {
  if (tocBook == null || $('#view-reader').hidden === false) tocBook = R.b;
  $('#toc-books').innerHTML = LIB.books.map((b, i) => `<button data-b="${i}" class="${i === tocBook ? 'on' : ''}">${esc(SHORT[i] || b.title)}</button>`).join('');
  $$('#toc-books button').forEach(x => x.onclick = () => { tocBook = +x.dataset.b; renderTOCList(); $$('#toc-books button').forEach(y => y.classList.toggle('on', y === x)); });
  renderTOCList();
}
function renderTOCList() {
  const b = tocBook, bk = LIB.books[b], pb = store.get('posByBook', {})[b];
  $('#toc-list').innerHTML = bk.sections.map((s, i) => {
    const cur = b === R.b && i === R.s;
    const done = pb && i < pb.s;
    const mins = Math.max(1, Math.round(s.words / (statsSummary().wpm || 240)));
    return `<li class="${s.kind}${cur ? ' cur' : ''}${done ? ' done' : ''}"><button data-s="${i}"><span>${esc(secLabel(b, i))}</span>${s.kind === 'part' ? '' : `<small>${mins} min</small>`}</button></li>`;
  }).join('');
  $$('#toc-list button').forEach(x => x.onclick = () => { leavePanel(); if ($('#view-reader').hidden) openReader(b, +x.dataset.s, null, true); else jumpTo(b, +x.dataset.s, null); });
  $('#toc-list .cur')?.scrollIntoView({ block: 'center' });
}

// —— search
function runSearch() {
  const q = $('#search-q').value.trim();
  const out = $('#search-results'), count = $('#search-count');
  if (q.length < 2) { out.innerHTML = ''; count.textContent = ''; return; }
  const all = $('#search-scope').value === 'all';
  const ql = q.toLowerCase(); const res = []; let total = 0;
  LIB.books.forEach((bk, b) => {
    if (!all && b !== R.b) return;
    bk.sections.forEach((s, si) => s.blocks.forEach((x, i) => {
      const t = x.text; if (!t) return;
      const tl = t.toLowerCase(); let k = tl.indexOf(ql);
      while (k >= 0) { total++; if (res.length < 400) res.push({ b, s: si, i, k, t }); k = tl.indexOf(ql, k + ql.length); }
    }));
  });
  count.textContent = total ? `${total.toLocaleString()} match${total === 1 ? '' : 'es'}${total > 400 ? ' (showing first 400)' : ''}` : 'No matches.';
  out.innerHTML = res.map((r, n) => {
    let a = Math.max(0, r.k - 70), z = Math.min(r.t.length, r.k + q.length + 90);
    if (a) { const sp = r.t.indexOf(' ', a); if (sp > 0 && sp < r.k) a = sp + 1; }
    if (z < r.t.length) { const sp = r.t.lastIndexOf(' ', z); if (sp > r.k + q.length) z = sp; }
    return `<li><button data-n="${n}"><div class="where">${esc(SHORT[r.b] || LIB.books[r.b].title)} · ${esc(secLabel(r.b, r.s))}</div><div class="ctx">${a ? '…' : ''}${esc(r.t.slice(a, r.k))}<mark>${esc(r.t.slice(r.k, r.k + q.length))}</mark>${esc(r.t.slice(r.k + q.length, z))}${z < r.t.length ? '…' : ''}</div></button></li>`;
  }).join('');
  $$('#search-results button').forEach(x => x.onclick = () => {
    const r = res[+x.dataset.n]; leavePanel();
    if ($('#view-reader').hidden) openReader(r.b, r.s, { i: r.i, o: r.k }, true);
    else jumpTo(r.b, r.s, { i: r.i, o: r.k }, { flash: r.i });
    setTimeout(() => flashBlock(r.i), 60);
  });
}
function wireSearch() {
  let t; $('#search-q').oninput = () => { clearTimeout(t); t = setTimeout(runSearch, 220); };
  $('#search-form').onsubmit = e => { e.preventDefault(); runSearch(); };
  $('#search-scope').onchange = runSearch;
}

// —— notes
let notesTab = 'all';
function renderNotes() {
  const scopeAll = $('#notes-scope').value === 'all' || $('#view-reader').hidden;
  if ($('#view-reader').hidden) $('#notes-scope').value = 'all';
  const inScope = x => scopeAll || x.b === R.b;
  let items = [];
  if (notesTab !== 'bm') items.push(...store.get('highlights', []).filter(inScope).filter(h => notesTab === 'all' || (notesTab === 'note' ? h.note : true)).map(h => ({ kind: 'h', ...h, i: h.segs[0].i, o: h.segs[0].a })));
  if (notesTab === 'all' || notesTab === 'bm') items.push(...store.get('bookmarks', []).filter(inScope).map(x => ({ kind: 'bm', ...x })));
  items.sort((a, b) => a.b - b.b || a.s - b.s || a.i - b.i || a.o - b.o);
  const list = $('#notes-list');
  if (!items.length) { list.innerHTML = `<li class="empty">${notesTab === 'bm' ? 'No bookmarks yet. Tap the ribbon icon (or press B) to mark a page.' : 'Nothing yet. Select any text in the book to highlight it or add a note.'}</li>`; return; }
  list.innerHTML = items.map(x => `<li data-id="${x.id}" data-k="${x.kind}">
    <div class="where"><span>${esc(SHORT[x.b] || '')} · ${esc(secLabel(x.b, x.s))}</span><span>${new Date(x.at).toLocaleDateString()}</span></div>
    <div class="q ${x.kind === 'h' ? 'c-' + x.color : ''}" data-go>${x.kind === 'bm' ? '🔖 ' : ''}${esc((x.text || '').slice(0, 400))}${(x.text || '').length > 400 ? '…' : ''}</div>
    ${x.note ? `<div class="n">${esc(x.note)}</div>` : ''}
    <div class="acts"><button data-go>Go to</button>${x.kind === 'h' ? `<button data-edit>${x.note ? 'Edit note' : 'Add note'}</button>` : ''}<button data-del>Delete</button></div></li>`).join('');
  $$('#notes-list li[data-id]').forEach(li => {
    const x = items.find(y => y.id === li.dataset.id);
    $$('[data-go]', li).forEach(g => g.onclick = () => { leavePanel(); const a = { i: x.i, o: x.o }; if ($('#view-reader').hidden) openReader(x.b, x.s, a, true); else jumpTo(x.b, x.s, a); setTimeout(() => flashBlock(x.i), 60); });
    $('[data-edit]', li)?.addEventListener('click', () => editNote(x.id));
    $('[data-del]', li).onclick = () => {
      if (x.kind === 'h') saveHighlights(store.get('highlights', []).filter(y => y.id !== x.id));
      else store.set('bookmarks', store.get('bookmarks', []).filter(y => y.id !== x.id));
      renderNotes(); if (!$('#view-reader').hidden && x.b === R.b && x.s === R.s) { rerenderKeep(); }
    };
  });
}
function wireNotes() {
  $$('#notes-tabs button').forEach(b => b.onclick = () => { notesTab = b.dataset.t; $$('#notes-tabs button').forEach(y => y.classList.toggle('on', y === b)); renderNotes(); });
  $('#notes-scope').onchange = renderNotes;
  $('#notes-export').onclick = () => {
    const hs = store.get('highlights', []), bms = store.get('bookmarks', []);
    let md = `# My Dune notes\n\n_Exported ${new Date().toLocaleString()}_\n`;
    LIB.books.forEach((bk, b) => {
      const items = [...hs.filter(h => h.b === b).map(h => ({ ...h, i: h.segs[0].i, k: 'h' })), ...bms.filter(x => x.b === b).map(x => ({ ...x, k: 'bm' }))].sort((a, c) => a.s - c.s || a.i - c.i);
      if (!items.length) return;
      md += `\n## ${bk.title}\n`;
      let lastS = -1;
      for (const x of items) {
        if (x.s !== lastS) { md += `\n### ${secLabel(b, x.s)}\n\n`; lastS = x.s; }
        md += x.k === 'bm' ? `- 🔖 Bookmark: “${x.text}…”\n` : `> ${x.text.replace(/\n/g, ' ')}\n${x.note ? `\n${x.note}\n` : ''}\n`;
      }
    });
    download('dune-notes.md', md, 'text/markdown');
  };
}

// —— reading settings
function renderType() {
  const s = S();
  $('#themes').innerHTML = THEMES.map(([id, name, bg, fg]) => `<button class="swatch${s.theme === id ? ' on' : ''}" data-v="${id}" title="${name}"><i style="background:${bg};color:${fg}">Aa</i><span>${name}</span></button>`).join('');
  $('#fonts').innerHTML = FONTS.map(([id, name, fam]) => `<button data-v="${id}" class="${s.font === id ? 'on' : ''}" style="font-family:${fam}">${name}</button>`).join('');
  $('#t-size').value = s.size; $('#t-lead').value = s.lead; $('#t-width').value = s.width;
  $$('#t-mode button').forEach(b => b.classList.toggle('on', b.dataset.v === s.mode));
  $('#t-spread').checked = s.spread; $('#t-justify').checked = s.justify; $('#t-hyph').checked = s.hyph; $('#t-lex').checked = s.lex;
  $('#t-dim').value = s.dim; $('#t-warm').value = s.warm; $('#t-rest').checked = s.rest; $('#t-wake').checked = s.wake;
}
function wireType() {
  const change = (patch, relayout = true) => {
    const a = !$('#view-reader').hidden && R.ready ? currentAnchor() : null;
    setS(patch); applySettings();
    if (a) {
      if (relayout === 'render') renderSection(R.b, R.s, a);
      else if (relayout) { layout(); gotoAnchor(a); updateRibbon(); }
    }
    renderType();
  };
  $('#themes').onclick = e => { const b = e.target.closest('[data-v]'); if (b) change({ theme: b.dataset.v }, false); };
  $('#fonts').onclick = e => { const b = e.target.closest('[data-v]'); if (b) change({ font: b.dataset.v }); };
  $('#t-size').oninput = e => change({ size: +e.target.value });
  $('#t-lead').oninput = e => change({ lead: +e.target.value });
  $('#t-width').oninput = e => change({ width: +e.target.value });
  $$('[data-step]').forEach(b => b.onclick = () => { const [k, d] = b.dataset.step.split(':'); change({ [k]: clamp(S()[k] + +d, 14, 30) }); });
  $('#t-mode').onclick = e => { const b = e.target.closest('[data-v]'); if (b) change({ mode: b.dataset.v }, 'render'); };
  $('#t-spread').onchange = e => change({ spread: e.target.checked });
  $('#t-justify').onchange = e => change({ justify: e.target.checked });
  $('#t-hyph').onchange = e => change({ hyph: e.target.checked });
  $('#t-lex').onchange = e => change({ lex: e.target.checked }, 'render');
  $('#t-dim').oninput = e => change({ dim: +e.target.value }, false);
  $('#t-warm').oninput = e => change({ warm: +e.target.value }, false);
  $('#t-rest').onchange = e => change({ rest: e.target.checked }, false);
  $('#t-wake').onchange = e => { change({ wake: e.target.checked }, false); requestWake(); };
}

// —— sound
function renderSound() {
  const lv = store.get('sound.levels', defaultLevels());
  $('#sc-toggle').textContent = soundscape.on ? 'Silence the desert' : 'Start the desert';
  $('#sc-toggle').classList.toggle('on', soundscape.on);
  $('#sc-master').value = store.get('sound.master', 0.6);
  $('#sc-layers').innerHTML = LAYERS.map(L => `<label class="layer"><b>${L.name}</b><small>${L.hint}</small><input type="range" min="0" max="1" step="0.01" value="${lv[L.id] || 0}" data-l="${L.id}"></label>`).join('');
  $$('#sc-layers input').forEach(i => i.oninput = () => soundscape.setLevel(i.dataset.l, +i.value));
  renderMusic();
  const sleepAt = store.get('sound.sleepAt', 0);
  const left = sleepAt > Date.now() ? Math.round((sleepAt - Date.now()) / 60000) : 0;
  $$('#sleep button').forEach(b => b.classList.toggle('on', left ? +b.dataset.v >= left && +b.dataset.v - left < 15 : b.dataset.v === '0'));
}
function renderMusic() {
  const tracks = music.list();
  $('#mu-list').innerHTML = tracks.length ? tracks.map((t, i) => `<li class="${i === music.idx ? 'cur' : ''}"><button class="t" data-i="${i}">${esc(t.name)}</button><button class="x" data-del="${t.id}">remove</button></li>`).join('')
    : '<li class="empty">No music yet.</li>';
  $$('#mu-list .t').forEach(b => b.onclick = () => music.play(+b.dataset.i));
  $$('#mu-list .x').forEach(b => b.onclick = () => music.remove(b.dataset.del));
  $('#mu-play svg use').setAttribute('href', music.playing ? '#i-pause' : '#i-play');
  $('#mu-now').textContent = music.current ? (music.playing ? '♪ ' : '') + music.current.name : '';
  $('#mu-vol').value = store.get('music.volume', 0.6);
  $('#mu-mode').value = store.get('music.mode', 'loop');
}
function wireSound() {
  $('#sc-toggle').onclick = async () => { soundscape.on ? soundscape.stop() : await soundscape.start(); renderSound(); };
  $('#sc-master').oninput = e => soundscape.setMaster(+e.target.value);
  $('#mu-add').onchange = async e => { await music.add([...e.target.files]); e.target.value = ''; toast('Music added'); };
  $('#mu-play').onclick = () => music.toggle(); $('#mu-next').onclick = () => music.next(); $('#mu-prev').onclick = () => music.prev();
  $('#mu-vol').oninput = e => music.setVolume(+e.target.value);
  $('#mu-mode').onchange = e => store.set('music.mode', e.target.value);
  music.onchange = () => { if (!$('#panel-sound').hidden) renderMusic(); };
  $('#sleep').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; setSleepTimer(+b.dataset.v); renderSound(); toast(+b.dataset.v ? `Sound will fade out in ${b.dataset.v} minutes` : 'Sleep timer off'); };
}

// ———————————————————————————————— planets (drawn procedurally, original art)
const PLANETS = {
  caladan: { base: ['#9fd6e6', '#2a7fa6', '#0a2a40'], land: '#4f8d55', landAlpha: 0.9, freq: '0.011', seed: 7, cloud: '#ffffff', cloudAlpha: 0.55, glow: '#6fc6ff' },
  giedi: { base: ['#6b5552', '#2b1d1c', '#090505'], land: '#ff6a33', landAlpha: 0.85, freq: '0.14', k: 11, off: -6.2, seed: 4, cloud: '#8a7766', cloudAlpha: 0.35, glow: '#ff4b2b' },
  kaitain: { base: ['#ffe3a0', '#c39136', '#3b2406'], land: '#8a5ab0', landAlpha: 0.35, freq: '0.006 0.03', seed: 11, cloud: '#fff2d0', cloudAlpha: 0.3, glow: '#ffd27a', ring: true },
  arrakis: { base: ['#ffd59a', '#d0843a', '#4a1f08'], land: '#9a4f1c', landAlpha: 0.55, freq: '0.004 0.05', seed: 2, cloud: '#fff0d8', cloudAlpha: 0.12, glow: '#ffae5c', cap: true },
};
function planetSVG(key) {
  const p = PLANETS[key]; if (!p) return '';
  const id = 'pl-' + key;
  const mask = (alpha, k = 7, off = -3.6) => `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${k} 0 0 0 ${off}`;
  const ring = (front) => `<g transform="rotate(-16 200 200)"${front ? ` clip-path="url(#${id}-front)"` : ''}><ellipse cx="200" cy="200" rx="236" ry="46" fill="none" stroke="url(#${id}-ring)" stroke-width="16" opacity=".75"/><ellipse cx="200" cy="200" rx="212" ry="41" fill="none" stroke="url(#${id}-ring)" stroke-width="5" opacity=".5"/></g>`;
  return `<svg class="planet" viewBox="0 0 400 400" aria-hidden="true">
    <defs>
      <radialGradient id="${id}-base" cx="34%" cy="30%" r="78%"><stop offset="0" stop-color="${p.base[0]}"/><stop offset=".5" stop-color="${p.base[1]}"/><stop offset="1" stop-color="${p.base[2]}"/></radialGradient>
      <radialGradient id="${id}-shade" cx="32%" cy="28%" r="82%"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".82" stop-color="#000" stop-opacity=".72"/><stop offset="1" stop-color="#000" stop-opacity=".95"/></radialGradient>
      <radialGradient id="${id}-glow" cx="50%" cy="50%" r="50%"><stop offset=".72" stop-color="${p.glow}" stop-opacity=".55"/><stop offset=".8" stop-color="${p.glow}" stop-opacity=".18"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-ring" x1="0" x2="1"><stop offset="0" stop-color="${p.glow}" stop-opacity=".1"/><stop offset=".5" stop-color="#fff3d6" stop-opacity=".9"/><stop offset="1" stop-color="${p.glow}" stop-opacity=".1"/></linearGradient>
      <clipPath id="${id}-clip"><circle cx="200" cy="200" r="150"/></clipPath>
      <clipPath id="${id}-front"><rect x="-200" y="200" width="800" height="400"/></clipPath>
      <filter id="${id}-land" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${p.freq}" numOctaves="5" seed="${p.seed}"/><feColorMatrix values="${mask(1, p.k || 7, p.off || -3.6)}"/><feComponentTransfer result="m"><feFuncA type="linear" slope="${p.landAlpha}"/></feComponentTransfer><feFlood flood-color="${p.land}" result="f"/><feComposite in="f" in2="m" operator="in"/></filter>
      <filter id="${id}-cloud" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.045" numOctaves="4" seed="${p.seed + 20}"/><feColorMatrix values="${mask(1, 5, -2.6)}"/><feComponentTransfer result="m"><feFuncA type="linear" slope="${p.cloudAlpha}"/></feComponentTransfer><feFlood flood-color="${p.cloud}" result="f"/><feComposite in="f" in2="m" operator="in"/></filter>
      <filter id="${id}-blur"><feGaussianBlur stdDeviation="6"/></filter>
    </defs>
    <circle cx="200" cy="200" r="196" fill="url(#${id}-glow)"/>
    ${p.ring ? ring(false) : ''}
    <g clip-path="url(#${id}-clip)">
      <circle cx="200" cy="200" r="150" fill="url(#${id}-base)"/>
      <rect x="50" y="50" width="300" height="300" filter="url(#${id}-land)" fill="#000"/>
      <rect x="50" y="50" width="300" height="300" filter="url(#${id}-cloud)" fill="#000"/>
      ${p.cap ? `<ellipse cx="190" cy="62" rx="70" ry="22" fill="#fff6e6" opacity=".55" filter="url(#${id}-blur)"/>` : ''}
      <circle cx="200" cy="200" r="150" fill="url(#${id}-shade)"/>
    </g>
    <circle cx="200" cy="200" r="150" fill="none" stroke="${p.glow}" stroke-opacity=".35" stroke-width="1.5"/>
    ${p.ring ? ring(true) : ''}
  </svg>`;
}
const STARS = (() => {
  let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let c = '';
  for (let i = 0; i < 170; i++) c += `<circle cx='${(rnd() * 600).toFixed(1)}' cy='${(rnd() * 600).toFixed(1)}' r='${(0.3 + rnd() * rnd() * 1.4).toFixed(2)}' fill='%23fff' fill-opacity='${(0.25 + rnd() * 0.7).toFixed(2)}'/>`;
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E${c}%3C/svg%3E")`;
})();
document.documentElement.style.setProperty('--stars', STARS);

// ———————————————————————————————— codex
function spoilerStage() {
  const manual = store.get('spoiler', 'auto');
  if (manual !== 'auto') return +manual;
  const f = store.get('furthest', { b: 0, frac: 0 });
  return clamp(f.b + 1 + (f.frac > 0.97 ? 1 : 0), 1, 7);
}
let codexTab = 'people';
function renderCodex() {
  const sel = $('#spoiler'), manual = store.get('spoiler', 'auto');
  sel.innerHTML = `<option value="auto">Auto: ${esc(STAGES[spoilerStageAuto()].toLowerCase().replace(/dune|messiah|children|god emperor|heretics/g, m => m.replace(/\b\w/g, c => c.toUpperCase())))}</option>` + STAGES.slice(1).map((s, i) => `<option value="${i + 1}">${esc(s)}</option>`).join('');
  sel.value = manual;
  $('#codex-tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  sel.onchange = () => { store.set('spoiler', sel.value); renderCodexBody(); };
  $$('#codex-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === codexTab); b.onclick = () => { codexTab = b.dataset.t; renderCodex(); }; });
  renderCodexBody();
}
function spoilerStageAuto() { const f = store.get('furthest', { b: 0, frac: 0 }); return clamp(f.b + 1 + (f.frac > 0.97 ? 1 : 0), 1, 7); }
function renderCodexBody() {
  const body = $('#codex-body'), st = spoilerStage();
  body.classList.toggle('mapbody', codexTab === 'map'); body.scrollTop = 0;
  const initials = name => name.replace(/^(The|Duke|Lady|Princess|Baron|Dr\.|Count)\s+/, '').split(/[\s-]+/).filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join('');
  if (codexTab === 'people') {
    const vis = CHARACTERS.filter(c => c.at <= st);
    const hidden = CHARACTERS.length - vis.length;
    body.innerHTML = `<div class="filterbar"><input type="search" id="pp-q" placeholder="Find a character…"><div class="tabs" id="pp-house"><button data-h="" class="on">Everyone</button>${Object.entries(HOUSES).filter(([k]) => vis.some(c => c.house === k)).map(([k, h]) => `<button data-h="${k}">${esc(h.name)}</button>`).join('')}</div></div><div class="people" id="pp"></div>
      ${hidden ? `<p class="hidden-note">${hidden} more character${hidden === 1 ? '' : 's'} hidden by the spoiler shield.</p>` : ''}`;
    let house = '';
    const draw = () => {
      const q = $('#pp-q').value.toLowerCase();
      $('#pp').innerHTML = vis.filter(c => (!house || c.house === house) && (!q || (c.name + ' ' + (c.aka || '')).toLowerCase().includes(q))).map(c => {
        const h = HOUSES[c.house]; const lines = c.lines.filter(l => l[0] <= st); const more = c.lines.length - lines.length;
        return `<article class="person" style="--hc:${h.color};--nc:${h.color}"><div class="who"><span class="av">${esc(initials(c.name))}</span><div><h3>${esc(c.name)}</h3>${c.aka ? `<div class="aka">${esc(c.aka)}</div>` : ''}<div class="house">${esc(h.name)}</div></div></div>
          <ul>${lines.map(l => `<li>${esc(l[1])}</li>`).join('')}</ul><div class="from">First appears in ${esc(LIB?.books[c.at - 1]?.title || SHORT[c.at - 1])}${more ? ` · ${more} more detail${more > 1 ? 's' : ''} hidden` : ''}</div></article>`;
      }).join('') || '<p class="empty">Nobody by that name yet. They may be hidden by the spoiler shield.</p>';
    };
    $('#pp-q').oninput = draw;
    $$('#pp-house button').forEach(b => b.onclick = () => { house = b.dataset.h; $$('#pp-house button').forEach(y => y.classList.toggle('on', y === b)); draw(); });
    draw();
  } else if (codexTab === 'trees') {
    const nodeColor = (name, fallback) => { const c = CHARACTERS.find(x => x.name === name || x.name.endsWith(name) || name.startsWith(x.name)); return c ? HOUSES[c.house].color : fallback; };
    let fallback = '';
    const person = (name, note, vague) => vague
      ? `<div class="node vague"><span class="tx"><b>${esc(name)}</b></span></div>`
      : `<div class="node" style="--nc:${nodeColor(name, fallback)}"><span class="av">${esc(initials(name))}</span><span class="tx"><b>${esc(name)}</b>${note ? `<i>${esc(note)}</i>` : ''}</span></div>`;
    const nodeHTML = (n) => {
      if (n.at > st) return '';
      const note = n.note && (!n.noteAt || n.noteAt <= st) ? n.note : '';
      const me = person(n.name, note, /…/.test(n.name));
      const unions = (n.unions || []).filter(u => u.at <= st && u.with.at <= st);
      const kids = [...(n.children || [])].filter(c => c.at <= st);
      const partner = u => person(u.with.name, u.with.note);
      let html = '';
      if (unions.length === 1 && !kids.length) {
        const u = unions[0];
        html = `<div class="couple">${me}<span class="union">${esc(u.label || '')}</span>${partner(u)}</div>`;
        const ch = (u.children || []).filter(c => c.at <= st);
        if (ch.length) html += `<ul>${ch.map(c => `<li>${nodeHTML(c)}</li>`).join('')}</ul>`;
        return html;
      }
      html = me;
      if (unions.length) {
        html = `<div class="couple">${me}</div><ul>` + unions.map(u => {
          const ch = (u.children || []).filter(c => c.at <= st);
          return `<li><div class="couple"><span class="union">${esc(u.label || '')}</span>${partner(u)}</div>${ch.length ? `<ul>${ch.map(c => `<li>${nodeHTML(c)}</li>`).join('')}</ul>` : ''}</li>`;
        }).join('') + kids.map(c => `<li>${nodeHTML(c)}</li>`).join('') + '</ul>';
      } else if (kids.length) html += `<ul>${kids.map(c => `<li>${nodeHTML(c)}</li>`).join('')}</ul>`;
      return html;
    };
    body.innerHTML = `<div class="trees">${TREES.map((t, k) => {
      const roots = t.roots || [t.root];
      fallback = HOUSES[t.house].color;
      return `<section class="tree-card${k === 0 ? ' wide' : ''}" style="--hc:${fallback}">${planetSVG(t.planet)}
        <header><h3>${esc(t.title)}</h3><div class="world">${esc(t.world || '')}</div></header>
        <div class="tree-scroll"><ul class="ft">${roots.filter(r => r.at <= st).map(r => `<li>${nodeHTML(r)}</li>`).join('')}</ul></div></section>`;
    }).join('')}<p class="hidden-note">Branches appear as you read further. Change the spoiler shield above to see more.</p></div>`;
    if (innerWidth > 760) $$('.tree-scroll', body).forEach(t => {
      const ft = $('.ft', t), room = t.clientWidth - 20, need = ft.offsetWidth;
      if (need > room) ft.style.zoom = Math.max(0.68, room / need).toFixed(3);
      t.scrollLeft = (t.scrollWidth - t.clientWidth) / 2;
    });
  } else if (codexTab === 'lexicon') {
    const seen = new Set(), entries = [];
    for (const e of GLOSS.values()) if (!seen.has(e.term)) { seen.add(e.term); entries.push(e); }
    entries.sort((a, b) => a.term.localeCompare(b.term));
    const vis = entries.filter(e => e.at <= st);
    body.innerHTML = `<div class="lexicon"><div class="filterbar"><input type="search" id="lx-q" placeholder="Search ${vis.length} terms…"></div><div id="lx"></div>
      <p class="hidden-note">Entries marked “Terminology of the Imperium” come from the glossary in your copy of Dune.${entries.length - vis.length ? ` ${entries.length - vis.length} later terms hidden by the spoiler shield.` : ''}</p></div>`;
    const draw = () => {
      const q = $('#lx-q').value.toLowerCase(); let last = '';
      $('#lx').innerHTML = '<dl>' + vis.filter(e => !q || e.term.toLowerCase().includes(q) || e.text.toLowerCase().includes(q)).map(e => {
        const L = e.term[0]; const head = L !== last && !q ? `<div class="letter">${L}</div>` : ''; last = L;
        return `${head}<dt>${esc(e.term)}</dt><dd>${esc(e.text)}${e.src === 'Arrakis Reader notes' ? ' <small>· reader note</small>' : ''}</dd>`;
      }).join('') + '</dl>';
    };
    $('#lx-q').oninput = draw; draw();
  } else if (codexTab === 'map') {
    const found = findMap();
    if (!found) { body.innerHTML = '<p class="empty">No map page was found in this PDF.</p>'; return; }
    const notes = LIB.books[found.b].sections.findIndex(x => /^cartographic/i.test(x.title));
    body.innerHTML = `<div class="mapbox" id="mapbox"><div class="loading">Unrolling the map…</div></div>
      <div class="mapbar"><span class="muted small">Drag to move, pinch or double-tap to zoom</span>${notes >= 0 ? '<button class="chip" id="map-notes">Notes on the map</button>' : ''}
      <span class="zoomers"><button class="icon" id="mz-out" aria-label="Zoom out">−</button><button class="icon" id="mz-fit" aria-label="Whole map"><svg><use href="#i-fit"/></svg></button><button class="icon" id="mz-in" aria-label="Zoom in">+</button></span></div>`;
    getMap().then(m => {
      const box = $('#mapbox'); if (!box) return;
      box.innerHTML = m.svg; const z = zoomable(box, m);
      $('#mz-in').onclick = z.zoomIn; $('#mz-out').onclick = z.zoomOut; $('#mz-fit').onclick = z.reset;
    }).catch(() => { const box = $('#mapbox'); if (box) box.innerHTML = '<p class="empty">The map could not be read. In Settings, choose “Re-open the PDF”.</p>'; });
    if (notes >= 0) $('#map-notes').onclick = () => { leavePanel(); if ($('#view-reader').hidden) openReader(found.b, notes, null, true); else jumpTo(found.b, notes, null); };
  } else if (codexTab === 'timeline') {
    body.innerHTML = `<div class="timeline">${TIMELINE.map(t => {
      const bk = LIB.books[t.book]; const okay = t.at <= st;
      return `<div class="tl"><div class="gap">${esc(t.gap)}</div><h3>${esc(bk?.title || SHORT[t.book])}</h3><p>${okay ? esc(t.text) : '<span class="muted">Hidden until you reach this book.</span>'}</p><p class="muted small">${bk ? `${bk.sections.filter(s => s.kind === 'chapter').length} chapters · about ${Math.round(BOOKMETA[t.book].words / 1000)}k words · ${fmtHours(BOOKMETA[t.book].words / (statsSummary().wpm || 240) * 60)} of reading` : ''}</p></div>`;
    }).join('')}</div>`;
  }
}

// ———————————————————————————————— stats / journal
let lastAct = Date.now();
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
let restAcc = 0;
setInterval(() => {
  if (!LIB || $('#view-reader').hidden || document.hidden) return;
  if (Date.now() - lastAct > 3 * 60000 && !speaking) return;
  const st = store.get('stats', { days: {}, books: {}, secs: 0, words: 0, wsecs: 0 });
  const d = today();
  st.days[d] = (st.days[d] || 0) + 15; st.books[R.b] = (st.books[R.b] || 0) + 15; st.secs += 15; st.wsecs = (st.wsecs || 0) + 15;
  store.set('stats', st);
  if (S().rest) { restAcc += 15; if (restAcc >= 20 * 60) { restAcc = 0; toast('Rest your eyes — look at something far away for 20 seconds.', 6000); } }
}, 15000);

function countWords(prev, pos) {
  if (!prev || prev.b !== pos.b) return;
  const a = BOOKMETA[pos.b].secStart[prev.s] + (LIB.books[prev.b].sections[prev.s]?.cum[prev.i] || 0);
  const z = BOOKMETA[pos.b].secStart[pos.s] + (LIB.books[pos.b].sections[pos.s]?.cum[pos.i] || 0);
  const d = z - a;
  if (d > 0 && d < 3000) { const st = store.get('stats', { days: {}, books: {}, secs: 0, words: 0, wsecs: 0 }); st.words += d; store.set('stats', st); }
}
function statsSummary() {
  const st = store.get('stats', { days: {}, books: {}, secs: 0, words: 0, wsecs: 0 });
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const d = new Date(); let streak = 0;
  if ((st.days[key(d)] || 0) < 60) d.setDate(d.getDate() - 1); // today not started yet: keep yesterday's streak
  while ((st.days[key(d)] || 0) >= 60) { streak++; d.setDate(d.getDate() - 1); }
  const wpm = st.wsecs > 600 && st.words > 2000 ? clamp(Math.round(st.words / (st.wsecs / 60)), 120, 600) : 0;
  return { todaySecs: st.days[today()] || 0, streak, total: st.secs, words: st.words, wpm, days: st.days, books: st.books };
}
const fmtMin = s => s === 0 ? '0 min' : s < 60 ? '<1 min' : `${Math.round(s / 60)} min`;
const fmtHours = s => s < 3600 ? fmtMin(s) : `${(s / 3600).toFixed(1)} h`;

function renderStats() {
  const s = statsSummary();
  const days = []; const d = new Date(); d.setDate(d.getDate() - 20);
  for (let k = 0; k < 21; k++) { const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; days.push([key, s.days[key] || 0, d.toLocaleDateString(undefined, { weekday: 'narrow' })]); d.setDate(d.getDate() + 1); }
  const max = Math.max(600, ...days.map(x => x[1]));
  const maxBook = Math.max(1, ...Object.values(s.books));
  $('#stats-body').innerHTML = `<div class="stats-grid">
    <div class="stat"><div class="v">${fmtMin(s.todaySecs)}</div><div class="k">Today</div></div>
    <div class="stat"><div class="v">${s.streak}</div><div class="k">Day streak</div></div>
    <div class="stat"><div class="v">${fmtHours(s.total)}</div><div class="k">Total reading</div></div>
    <div class="stat"><div class="v">${s.words.toLocaleString()}</div><div class="k">Words read</div></div>
    <div class="stat"><div class="v">${s.wpm || '—'}</div><div class="k">Words / minute${s.wpm ? '' : ' (soon)'}</div></div>
    <div class="stat"><div class="v">${store.get('highlights', []).length}</div><div class="k">Highlights & notes</div></div></div>
    <div class="chart"><h3>Last three weeks</h3><div class="bars">${days.map(x => `<div class="${x[1] ? '' : 'none'}" style="height:${(x[1] / max * 100).toFixed(1)}%" data-t="${fmtMin(x[1])}"></div>`).join('')}</div><div class="bar-labels">${days.map(x => `<span>${x[2]}</span>`).join('')}</div></div>
    <div class="book-times"><h3>Time per book</h3>${LIB.books.map((b, i) => `<div><span>${esc(b.title)}</span><i style="width:${((s.books[i] || 0) / maxBook * 100).toFixed(1)}%"></i><span class="muted">${fmtHours(s.books[i] || 0)}</span></div>`).join('')}</div>`;
}

// ———————————————————————————————— prefs & backup
function renderPrefs() {
  navigator.storage?.estimate?.().then(e => { $('#storage-info').textContent = `Using ${(e.usage / 1048576).toFixed(0)} MB of storage on this device.`; });
}
function wirePrefs() {
  $('#bk-export').onclick = () => {
    const data = { app: 'arrakis-reader', v: 1, at: new Date().toISOString(), kv: {} };
    for (const k of ['settings', 'pos', 'posByBook', 'bookmarks', 'highlights', 'stats', 'furthest', 'spoiler', 'sound.levels', 'sound.master', 'music.volume', 'music.mode']) data.kv[k] = store.get(k);
    download(`arrakis-reader-backup-${today()}.json`, JSON.stringify(data, null, 1), 'application/json');
  };
  $('#bk-import').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'arrakis-reader') throw new Error('Not an Arrakis Reader backup.');
      for (const [k, v] of Object.entries(data.kv)) if (v !== undefined && v !== null) store.set(k, v);
      await store.flush(); applySettings();
      toast('Backup restored');
      if (LIB) showLibrary();
    } catch (err) { toast('Could not restore: ' + err.message, 5000); }
    e.target.value = '';
  };
  $('#re-import').onclick = () => { leavePanel(); showImport(); };
  $('#wipe').onclick = async () => {
    if (!confirm('Erase the book, your notes, highlights, bookmarks, music and progress from this device?')) return;
    await db.clear('kv'); await db.clear('files'); localStorage.clear(); location.reload();
  };
}

// ———————————————————————————————— read aloud
let speaking = false, spk = null, spkErr = 0;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  const score = v => (/natural|neural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/google|microsoft|siri|daniel|samantha|arthur|serena/i.test(v.name) ? 2 : 0) + (/en-GB/i.test(v.lang) ? 1 : 0) + (v.localService ? 0.5 : 0);
  return vs.sort((a, b) => score(b) - score(a))[0];
}
function chunks(text) {
  const parts = text.match(/[^.!?…]+[.!?…]+[”’"']*\s*|[^.!?…]+$/g) || [text];
  const out = []; let cur = '';
  for (const p of parts) { if ((cur + p).length > 220 && cur) { out.push(cur); cur = p; } else cur += p; }
  if (cur.trim()) out.push(cur);
  return out;
}
function startSpeaking(from) {
  if (!('speechSynthesis' in window)) return toast('Read-aloud is not supported in this browser.');
  stopSpeaking(true);
  const a = from || currentAnchor();
  speaking = true; spk = { b: R.b, s: R.s, i: a.i, o: a.o };
  $('#listen-bar').hidden = false; $('#r-listen').classList.add('on');
  $('#ls-rate').value = S().rate;
  speakBlock();
}
function speakBlock() {
  if (!speaking) return;
  const sec = LIB.books[spk.b].sections[spk.s];
  while (spk.i < sec.blocks.length && !sec.blocks[spk.i].text) spk.i++;
  if (spk.i >= sec.blocks.length) {
    const n = nextSec(spk.b, spk.s); if (!n) return stopSpeaking();
    spk = { b: n.b, s: n.s, i: 0, o: 0 };
    renderSection(n.b, n.s, null, { keepSpeech: true });
    return setTimeout(speakBlock, 300);
  }
  const blk = sec.blocks[spk.i];
  $$('#flow .speaking').forEach(e => e.classList.remove('speaking'));
  const el = $(`#flow [data-i="${spk.i}"]`);
  if (el) { el.classList.add('speaking'); ensureVisible(spk.i); }
  const text = (blk.t === 'term' ? blk.term + '. ' : '') + blk.text.slice(spk.o || 0);
  const parts = chunks(text); let k = 0;
  const say = () => {
    if (!speaking) return;
    if (k >= parts.length) { spk.i++; spk.o = 0; return speakBlock(); }
    const u = new SpeechSynthesisUtterance(parts[k++]);
    const v = pickVoice(); if (v) u.voice = v;
    u.rate = S().rate; u.pitch = 1;
    u.onend = () => { spkErr = 0; say(); };
    u.onerror = e => {
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      if (++spkErr > 2) { stopSpeaking(); toast('Read-aloud is not available — no voice could be started on this device.', 5000); } else say();
    };
    speechSynthesis.speak(u);
  };
  say();
}
function ensureVisible(i) {
  if (S().mode === 'scroll') { const el = $(`#flow [data-i="${i}"]`); const vp = $('#viewport'); const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 60) vp.scrollBy({ top: r.top - 120, behavior: 'smooth' }); return; }
  const el = $(`#flow [data-i="${i}"]`); const rs = el.getClientRects(); const fl = $('#flow').getBoundingClientRect();
  const first = Math.floor((rs[0].left - fl.left + 2) / R.stride);
  if (first !== R.page) { goTo(first, true); savePosSoon(); }
}
function stopSpeaking(quiet) {
  if (!speaking && quiet) return;
  speaking = false;
  try { speechSynthesis.cancel(); } catch {}
  $('#listen-bar').hidden = true; $('#r-listen').classList.remove('on');
  $$('#flow .speaking').forEach(e => e.classList.remove('speaking'));
}
function stopSpeakingIfMoving(b, s) { if (speaking && spk && (spk.b !== b || spk.s !== s)) stopSpeaking(); }
function wireListen() {
  $('#ls-stop').onclick = () => stopSpeaking();
  $('#ls-play').onclick = () => {
    if (speechSynthesis.paused) { speechSynthesis.resume(); $('#ls-play use').setAttribute('href', '#i-pause'); }
    else { speechSynthesis.pause(); $('#ls-play use').setAttribute('href', '#i-play'); }
  };
  $('#ls-rate').onchange = e => { setS({ rate: +e.target.value }); if (speaking) { const cur = { i: spk.i, o: 0 }; startSpeaking(cur); } };
  window.speechSynthesis?.getVoices();
}

// ———————————————————————————————— misc
let wakeLock = null;
async function requestWake() {
  try {
    if (S().wake && !$('#view-reader').hidden && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) requestWake(); else savePos(); });

function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), ms);
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

wireReader(); wirePop(); wirePanels(); wireSearch(); wireNotes(); wireType(); wireSound(); wirePrefs(); wireListen();
boot();

// For debugging in the console.
window.arrakis = { R, store, spoilerStage, currentAnchor, get LIB() { return LIB; } };
