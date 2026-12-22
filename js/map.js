// The map of Arrakis. The picture itself comes from the reader's own PDF; it is small and its
// lettering is too blurred to read, so this redraws it larger in the theme's colours and prints
// clean place names over the smudged ones. Coordinates are pixels of the original 501 × 385 picture.
export const MAP_W = 501, MAP_H = 385;

// [text, centre x, centre y, size, style, rotation]   style: r = region, p = place, n = note
const LABELS = [
  ['The Funeral Plain', 93, 48, 9.5, 'r'], ['The Great Flat', 72, 157, 12, 'r'],
  ['Sietch Tabr', 156, 78.5, 6, 'p'], ['Bight of the Cliff', 166, 101.5, 6, 'p'], ['Rock Outcroppings', 171, 50, 5.4, 'p', 67],
  ['Cave of Riches', 206, 60.5, 6, 'p'], ['Tuono Basin', 210, 76.5, 6, 'p'], ['Shield Wall', 200, 86.8, 6.6, 'r'], ['Mt. Idaho', 207, 116.8, 6, 'p'],
  ['Splintered', 232, 95, 5.6, 'p'], ['Rock', 232, 101.5, 5.6, 'p'], ['Plastic', 241, 36, 5.6, 'p'], ['Basin', 240, 44, 5.6, 'p'],
  ['Observatory Mt.', 282, 37, 6, 'p'], ['Broken Land', 292, 62.8, 6, 'p'], ['Old Gap', 334, 56, 5.8, 'p'], ['Arrakeen', 357, 63.4, 6.4, 'c'],
  ['Rimwall West', 362, 72.6, 5.8, 'p'], ['Basin', 370, 85.3, 5.6, 'p'], ['Tsimpo', 279, 76.2, 5.6, 'p'], ['Arsunt', 288, 84.2, 5.4, 'p'], ['Carthag', 314, 84.6, 6, 'c'],
  ['Hagga', 275.5, 99, 6, 'r'], ['Basin', 275.5, 107.2, 6, 'r'], ['Imperial', 328, 106.6, 8, 'r'], ['Basin', 329, 116.4, 8, 'r'],
  ['Sihaya', 419, 95, 6.4, 'p'], ['Ridge', 448, 95, 6.4, 'p'], ['Shield Wall', 371, 137, 7.6, 'r'], ['Gara Kulon', 463.5, 146, 6, 'p'],
  ['Hole-in-the-Rock', 349, 159, 5.8, 'p'], ['Red', 444, 167, 6, 'p'], ['Chasm', 440, 173.6, 6, 'p'], ['Wind Pass', 234, 180.8, 6, 'p'],
  ['The Minor Erg', 358, 198.6, 6.2, 'r'], ['Pasty Mesa', 419, 198.8, 6.2, 'r'], ['Polar Sink', 272, 194.4, 5.6, 'p'], ['N. Pole', 269, 210.4, 5.6, 'p'],
  ['20 thumpers to palmaries of', 80, 214.8, 5.6, 'n'], ['the South', 86, 223.6, 5.6, 'n'],
  ['False Wall East', 341, 223, 5.6, 'p', -38], ['Harg Pass', 338, 244.4, 5.8, 'p'], ['Shrine', 327, 251.8, 5.4, 'p'], ['Chin Rock', 355, 254.2, 5.6, 'p'],
  ['Smuggler', 409, 238.6, 6, 'p'], ['Communities', 413, 246, 6, 'p'], ['Tuek’s Sietch', 420, 256.8, 6.2, 'p'], ['False Wall South', 370, 278.4, 6.6, 'r'],
  ['False', 183, 247.6, 5.6, 'p'], ['Wall West', 183, 254, 5.6, 'p'], ['Habbanya Erg', 116, 246.8, 8, 'r'], ['Habbanya Ridge', 119, 282.6, 6.2, 'p'], ['Cave of Birds', 123, 295.4, 6, 'p'],
  ['Cielago Depression', 279, 300.6, 7, 'r'], ['Worm line', 261, 252.2, 5.2, 'n'],
  ['Pyon villages', 367, 322.2, 5.8, 'k'], ['Botanical testing stations', 367, 328.4, 5.8, 'k'], ['Sietch communities', 367, 335, 5.8, 'k'],
  ['Dorothy de Fontaine', 32, 371.4, 5.4, 'n'],
];

// Boxes holding the smudged lettering that the names above replace: [x, y, w, h, rotation about centre]
const WIPE = [
  [82, 35, 19, 9], [54, 53, 77, 9], [32, 131, 28, 11], [53, 151, 49, 14], [67, 172, 37, 11],
  [140, 75, 33, 8], [141, 98, 16.5, 7], [167, 98, 27, 7], [148, 46.5, 46, 7, 67],
  [187, 57, 38, 7], [194, 73, 31, 7], [182, 82.5, 36, 8], [194, 113, 28, 8], [219, 92, 27, 6.5], [224, 98, 15, 6.5], [230.5, 32.5, 20, 7.5], [230.5, 40.5, 16, 7],
  [260, 33.5, 45, 7], [274, 59, 36, 7.5], [326, 54, 20, 6.5], [341.5, 60, 25, 6.5], [342, 68.8, 39, 6.6], [361, 82, 17.5, 7], [269, 73, 20, 6.6], [279.5, 80.8, 23, 7], [302.5, 81, 20, 7.4],
  [266, 95.5, 18.5, 7], [266, 103.5, 19, 7.4], [311, 102.5, 34, 8.6], [319, 112.5, 20, 8.4], [407.5, 91.5, 23, 7.4], [439, 91.5, 18, 7.4], [349, 133, 43, 8.4], [448, 142.6, 31, 7],
  [325.5, 155.6, 46, 6.4], [438, 163.6, 11, 6.6], [429, 170.4, 21, 6.8], [220.5, 177, 26, 7], [334, 194.6, 51, 8.6], [399, 195, 37, 8.6], [260.5, 191, 24, 6.4], [258.5, 207, 21, 6.6],
  [40, 211.6, 79, 5.4], [72, 220, 30, 7.4], [322, 219.6, 34, 7, -38], [324, 241, 27.5, 6.4], [319, 248.4, 19.5, 6.6], [341, 250.4, 25, 7], [395.6, 235.4, 26, 6.6], [394, 242.4, 37.5, 7.4], [401, 253, 37.5, 7.4], [350, 274, 41, 8.6],
  [176, 244.4, 15, 6.6], [172, 250.8, 21, 7], [87, 242.6, 58, 9.4], [94, 278.6, 50.5, 8.2], [105, 291.4, 36, 8], [251, 296.4, 56, 8.4], [251.6, 249, 19, 6.4],
  [365, 318.6, 41, 6.8], [365, 325.2, 74, 6.4], [365, 331.4, 57, 7], [9, 366, 45, 11],
];

const css = v => getComputedStyle(document.body).getPropertyValue(v).trim();

// Enlarge the scan smoothly and turn "darkness" into crisp, theme-coloured ink on transparency.
function inkLayer(src, color) {
  const K = 4, W = MAP_W * K, H = MAP_H * K;
  const mid = document.createElement('canvas'); mid.width = W / 2; mid.height = H / 2;
  let g = mid.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, W / 2, H / 2);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(mid, 0, 0, W, H);
  g.fillStyle = '#fff';
  for (const [x, y, w, h, r = 0] of WIPE) { g.save(); g.translate((x + w / 2) * K, (y + h / 2) * K); g.rotate(r * Math.PI / 180); g.fillRect(-w / 2 * K, -h / 2 * K, w * K, h * K); g.restore(); }
  g.fillRect(249.2 * K, 8 * K, 2.9 * K, 366 * K); // the fold between the two scanned pages
  const im = g.getImageData(0, 0, W, H), d = im.data;
  const p = document.createElement('canvas').getContext('2d'); p.fillStyle = color; p.fillRect(0, 0, 1, 1);
  const [r, gr, b] = p.getImageData(0, 0, 1, 1).data;
  for (let i = 0; i < d.length; i += 4) {
    let t = 1 - (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    t = Math.max(0, Math.min(1, (t - 0.16) / 0.5)); t = t * t * (3 - 2 * t);
    d[i] = r; d[i + 1] = gr; d[i + 2] = b; d[i + 3] = t * 255;
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}

/** Build the map as an SVG so it stays sharp at every zoom level. */
export function buildMap(src) {
  const ratio = src.width / src.height;
  const known = Math.abs(ratio - MAP_W / MAP_H) < 0.02; // the picture these names belong to
  if (!known) { const w = MAP_W, h = MAP_W / ratio; return { w, h, svg: `<svg class="dmap" viewBox="0 0 ${w} ${h}"><image href="${src.toDataURL()}" width="${w}" height="${h}"/></svg>` }; }
  const text = LABELS.map(([t, x, y, s, k, r]) => `<text class="ml-${k}" x="${x}" y="${y}" font-size="${s}"${r ? ` transform="rotate(${r} ${x} ${y})"` : ''}>${t}</text>`).join('');
  return { w: MAP_W, h: MAP_H, svg: `<svg class="dmap" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Map of the northern hemisphere of Arrakis">
    <image href="${inkLayer(src, css('--epi'))}" width="${MAP_W}" height="${MAP_H}" opacity=".78"/><g dominant-baseline="central">${text}</g></svg>` };
}

/** Drag, pinch, wheel and double-tap zoom, done on the viewBox so lettering never blurs. */
export function zoomable(box, map) {
  const svg = box.querySelector('svg.dmap');
  const { w: MW, h: MH } = map;
  let v = { x: 0, y: 0, w: MW };
  const size = () => box.getBoundingClientRect();
  const fitW = () => { const s = size(); return Math.max(MW, MH * s.width / s.height) * 1.05; };
  const apply = () => {
    const s = size(), max = fitW(); if (!s.width || !s.height) return;
    v.w = Math.max(70, Math.min(max, v.w));
    const h = v.w * s.height / s.width;
    const lim = (p, span, full) => span >= full ? (full - span) / 2 : Math.max(0, Math.min(full - span, p));
    v.x = lim(v.x, v.w, MW); v.y = lim(v.y, h, MH);
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${h}`);
  };
  const zoom = (f, cx, cy) => {
    const s = size(), px = (cx - s.left) / s.width, py = (cy - s.top) / s.height, asp = s.height / s.width;
    const mx = v.x + px * v.w, my = v.y + py * v.w * asp;
    v.w = Math.max(70, Math.min(fitW(), v.w / f)); v.x = mx - px * v.w; v.y = my - py * v.w * asp; apply();
  };
  const reset = () => { const s = size(); v = { x: 0, y: 0, w: s.width < s.height ? MH * 1.05 * s.width / s.height : fitW() }; v.x = (MW - v.w) / 2; apply(); };
  const pts = new Map(); let tap = 0, moved = 0;
  box.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; });
  box.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const k = v.w / size().width, n = [e.clientX, e.clientY];
    moved += Math.abs(n[0] - p[0]) + Math.abs(n[1] - p[1]);
    if (pts.size === 2) {
      const o = [...pts.entries()].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(n[0] - o[0], n[1] - o[1]);
      pts.set(e.pointerId, n);
      v.x -= (n[0] - p[0]) / 2 * k; v.y -= (n[1] - p[1]) / 2 * k;
      if (d0 > 5) zoom(d1 / d0, (n[0] + o[0]) / 2, (n[1] + o[1]) / 2); return;
    }
    pts.set(e.pointerId, n); v.x -= (n[0] - p[0]) * k; v.y -= (n[1] - p[1]) * k; apply();
  });
  const up = e => {
    if (!pts.delete(e.pointerId) || pts.size || moved > 12 || e.type !== 'pointerup') return;
    if (Date.now() - tap < 320) { zoom(1.9, e.clientX, e.clientY); tap = 0; } else tap = Date.now();
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY); }, { passive: false });
  const mid = f => { const s = size(); zoom(f, s.left + s.width / 2, s.top + s.height / 2); };
  new ResizeObserver(apply).observe(box);
  reset();
  return { zoomIn: () => mid(1.5), zoomOut: () => mid(1 / 1.5), reset };
}
