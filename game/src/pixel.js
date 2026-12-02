// Copperpot Hollow — pixel-art layer.
// One job: the low-resolution canvas, the bitmap fonts and the pixel helpers
// that render.js draws through. The game draws at 320x200 and this layer
// upscales 4x with smoothing off, so every drawn pixel is a 4x4 block on
// screen. No external assets, no webfonts: both fonts are bitmaps stored as
// rows of bits below.

export const LOW_W = 320;
export const LOW_H = 200;
export const PX_SCALE = 4;
export const OUT_W = 1280;
export const OUT_H = 800;

let layer = null;
export function pixelLayer() {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = LOW_W;
    layer.height = LOW_H;
  }
  return layer;
}

export function pixelContext() {
  const c = pixelLayer().getContext('2d');
  c.imageSmoothingEnabled = false;
  return c;
}

export function blitPixel(outCtx) {
  outCtx.imageSmoothingEnabled = false;
  outCtx.drawImage(pixelLayer(), 0, 0, OUT_W, OUT_H);
}

// One filled pixel block. fillStyle assignments are cached on the context:
// px() is called thousands of times per frame and most calls repeat the
// previous colour, so skipping redundant state changes is a large share of
// the frame cost. Pattern fills (checker/speckle) reset the cache.
export function px(g, x, y, w, h, color) {
  if (g._pxFill !== color) {
    g.fillStyle = color;
    g._pxFill = color;
  }
  g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

// Filled box with a 1px border.
export function box(g, x, y, w, h, fill, edge) {
  px(g, x, y, w, h, edge);
  px(g, x + 1, y + 1, w - 2, h - 2, fill);
}

// 2x2 checker pattern of two colours, cached per pair.
const patternCache = new Map();
export function checker(g, x, y, w, h, c1, c2) {
  const key = 'ck' + c1 + '|' + c2;
  let pat = patternCache.get(key);
  if (!pat) {
    const pc = document.createElement('canvas');
    pc.width = 2;
    pc.height = 2;
    const p = pc.getContext('2d');
    p.fillStyle = c1;
    p.fillRect(0, 0, 2, 2);
    p.fillStyle = c2;
    p.fillRect(0, 0, 1, 1);
    p.fillRect(1, 1, 1, 1);
    pat = g.createPattern(pc, 'repeat');
    patternCache.set(key, pat);
  }
  g.fillStyle = pat;
  g._pxFill = pat;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

// 8x8 deterministic speckle: dots of c2 on a c1 field.
export function speckle(g, x, y, w, h, c1, c2) {
  const key = 'sp' + c1 + '|' + c2;
  let pat = patternCache.get(key);
  if (!pat) {
    const pc = document.createElement('canvas');
    pc.width = 8;
    pc.height = 8;
    const p = pc.getContext('2d');
    p.fillStyle = c1;
    p.fillRect(0, 0, 8, 8);
    p.fillStyle = c2;
    p.fillRect(1, 2, 1, 1);
    p.fillRect(5, 1, 1, 1);
    p.fillRect(3, 5, 1, 1);
    p.fillRect(6, 6, 1, 1);
    p.fillRect(0, 7, 1, 1);
    p.fillRect(4, 3, 1, 1);
    pat = g.createPattern(pc, 'repeat');
    patternCache.set(key, pat);
  }
  g.fillStyle = pat;
  g._pxFill = pat;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

// ---- glyph cache: text used to cost one fillRect per ink pixel (~3,000
// calls a frame). Each glyph is now pre-rendered once per (font, char,
// colour, scale) and blitted with one drawImage per character. ----
const glyphCache = new Map();
function cachedGlyph(rows, scale, color) {
  const key = rows.join('/') + '|' + scale + '|' + color;
  let c = glyphCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = rows[0].length * scale;
  c.height = rows.length * scale;
  const p = c.getContext('2d');
  p.fillStyle = color;
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      if (rows[j][i] === '1') p.fillRect(i * scale, j * scale, scale, scale);
    }
  }
  glyphCache.set(key, c);
  return c;
}

// Falling rain streaks over a rectangle. t is a frame counter; pass a frozen
// value in shot mode so screenshots stay deterministic.
export function rainStreaks(g, t, x0, y0, w, h) {
  const step = Math.floor(t * 2);
  for (let i = 0; i < 20; i++) {
    const x = x0 + ((i * 53 + 11) % w);
    const y = y0 + ((i * 29 + step) % h);
    px(g, x, y, 1, 4, 'rgba(127,184,232,0.55)');
    px(g, x, y + 5, 1, 2, 'rgba(127,184,232,0.30)');
  }
}

// ---- 5x7 bitmap font. Each glyph is 7 rows of 5 bits, '1' = ink. ----
const FONT5 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00001', '00010', '00100', '01000', '00100', '00010', '00001'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '★': ['00100', '01110', '11111', '01110', '01010', '00000', '00000'],
};

// ---- 3x5 bitmap font for fine print. Each glyph is 5 rows of 3 bits. ----
const FONT3 = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['011', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['101', '111', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['010', '101', '101', '101', '010'],
  '1': ['010', '010', '010', '010', '010'],
  '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '110', '101', '010'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['010', '101', '010', '101', '010'],
  '9': ['010', '101', '011', '001', '110'],
  ' ': ['000', '000', '000', '000', '000'],
  '.': ['000', '000', '000', '000', '010'],
  ',': ['000', '000', '000', '010', '100'],
  ':': ['000', '010', '000', '010', '000'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  "'": ['010', '010', '000', '000', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '+': ['000', '010', '111', '010', '000'],
  '/': ['001', '001', '010', '100', '100'],
  '(': ['001', '010', '010', '010', '001'],
  ')': ['100', '010', '010', '010', '100'],
  '=': ['000', '111', '000', '111', '000'],
  '%': ['101', '001', '010', '100', '101'],
  '★': ['010', '111', '010', '101', '000'],
};

// Bitmap fonts are all-caps: fold everything, and fold fancy punctuation
// from the game strings into glyphs that exist.
const NORMALIZE = {
  '—': '-', '–': '-', '·': ' ', '’': "'", '‘': "'", '×': 'X', '▸': '>', '♪': '', '“': '', '”': '',
};
export function normalizeText(str) {
  let out = '';
  for (const ch of String(str).toUpperCase()) out += NORMALIZE[ch] !== undefined ? NORMALIZE[ch] : ch;
  return out;
}

export function text5Width(str, scale = 1, adv = null) {
  const a = adv ?? 6 * scale;
  const s = normalizeText(str);
  if (s.length === 0) return 0;
  return s.length * a - (a - 5 * scale);
}

// Draw 5x7 text. x is the left edge, or the centre/right anchor when
// opts.align is 'center'/'right'. opts.adv tightens the letter spacing.
// opts.bold draws each glyph twice, 1px apart, for emphasis.
export function text5(g, str, x, y, color, opts = {}) {
  const scale = opts.scale || 1;
  const adv = opts.adv ?? 6 * scale;
  const bold = !!opts.bold;
  const s = normalizeText(str);
  let x0 = Math.round(x);
  const w = text5Width(s, scale, adv) + (bold ? 1 : 0);
  if (opts.align === 'center') x0 = Math.round(x - w / 2);
  else if (opts.align === 'right') x0 = Math.round(x - w);
  for (let k = 0; k < s.length; k++) {
    const glyph = cachedGlyph(FONT5[s[k]] || FONT5[' '], scale, color);
    g.drawImage(glyph, x0 + k * adv, Math.round(y));
    if (bold) g.drawImage(glyph, x0 + k * adv + 1, Math.round(y));
  }
  return w;
}

export function text3Width(str, adv = 4) {
  const s = normalizeText(str);
  if (s.length === 0) return 0;
  return s.length * adv - (adv - 3);
}

// Draw 3x5 fine print. Same anchoring as text5.
export function text3(g, str, x, y, color, opts = {}) {
  const adv = opts.adv ?? 4;
  const s = normalizeText(str);
  let x0 = Math.round(x);
  const w = text3Width(s, adv);
  if (opts.align === 'center') x0 = Math.round(x - w / 2);
  else if (opts.align === 'right') x0 = Math.round(x - w);
  for (let k = 0; k < s.length; k++) {
    g.drawImage(cachedGlyph(FONT3[s[k]] || FONT3[' '], 1, color), x0 + k * adv, Math.round(y));
  }
  return w;
}

// Word-wrap a string into lines of at most maxChars characters.
export function wrapText(str, maxChars) {
  const words = normalizeText(str).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length === 0) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += ' ' + word;
    else { lines.push(line); line = word; }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

// ---- tiny pixel sprites ----

// A leaf: stepped rows, w wide, 3 tall.
export function leaf(g, x, y, w, color) {
  px(g, x + 1, y, w - 2, 1, color);
  px(g, x, y + 1, w, 1, color);
  px(g, x + 1, y + 2, w - 2, 1, color);
}

// A 3x3 flower: plus-shaped petals with a white centre.
export function flower(g, x, y, color) {
  px(g, x + 1, y, 1, 1, color);
  px(g, x, y + 1, 3, 1, color);
  px(g, x + 1, y + 1, 1, 1, '#FFF3C4');
  px(g, x + 1, y + 2, 1, 1, color);
}

// A 4x4 fruit with a white highlight and a dark base pixel.
export function fruit(g, x, y, color) {
  px(g, x, y, 4, 4, color);
  px(g, x, y, 1, 1, 'rgba(255,255,255,0.85)');
  px(g, x + 3, y + 3, 1, 1, 'rgba(59,42,26,0.45)');
}

// A 3x4 water droplet.
export function droplet(g, x, y, color) {
  px(g, x + 1, y, 1, 1, color);
  px(g, x, y + 1, 3, 2, color);
  px(g, x + 1, y + 3, 1, 1, color);
}

// 7x7 sun and rain icons for the top bar.
const SUN7 = ['X..X..X', '.X.X.X.', '..XXX..', 'X.XXX.X', '..XXX..', '.X.X.X.', 'X..X..X'];
const RAIN7 = ['.XXXXX.', 'XXXXXXX', '.XXXXX.', '.......', '..X.X..', '.X...X.', '.......'];
export function drawSun7(g, x, y, color) {
  for (let j = 0; j < 7; j++) {
    for (let i = 0; i < 7; i++) {
      if (SUN7[j][i] === 'X') px(g, x + i, y + j, 1, 1, color);
    }
  }
}
export function drawRain7(g, x, y, cloud, drop) {
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 7; i++) {
      if (RAIN7[j][i] === 'X') px(g, x + i, y + j, 1, 1, cloud);
    }
  }
  for (let j = 4; j < 7; j++) {
    for (let i = 0; i < 7; i++) {
      if (RAIN7[j][i] === 'X') px(g, x + i, y + j, 1, 1, drop);
    }
  }
}

// 3x3 sun / rain icons for calendar cells.
export function drawSun3(g, x, y, color) {
  px(g, x + 1, y, 1, 1, color);
  px(g, x, y + 1, 3, 1, color);
  px(g, x + 1, y + 2, 1, 1, color);
}
export function drawRain3(g, x, y, color) {
  px(g, x, y, 2, 2, color);
  px(g, x + 1, y + 2, 1, 1, color);
}

// 5x5 speaker icon for the sound button.
export function drawSpeaker(g, x, y, color) {
  px(g, x, y, 1, 5, color);
  px(g, x + 1, y + 1, 1, 3, color);
  px(g, x + 2, y + 2, 1, 1, color);
}
