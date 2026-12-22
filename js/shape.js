// تشكيل الحروف العربية بمحرك HarfBuzz: نفس الناتج يُرسم في المعاينة وفي ملف PDF
import * as hb from '../vendor/hb.js';

export const FONTS = {
  amiri: { name: 'أميري', word: 'Amiri' },
  scheh: { name: 'شهرزاد', word: 'Scheherazade New' },
  naskh: { name: 'نسخ', word: 'Noto Naskh Arabic' },
  ruqaa: { name: 'رقعة', word: 'Aref Ruqaa' },
  kufi: { name: 'كوفي', word: 'Reem Kufi' }
};
export const loaded = {};
let fetchFont = async key => {
  const r = await fetch(new URL(`../fonts/${key}.ttf`, import.meta.url));
  if (!r.ok) throw new Error('تعذر تحميل الخط ' + key);
  return r.arrayBuffer();
};
export const setFontLoader = f => { fetchFont = f; };
const pending = {};
export function loadFont(key) {
  return pending[key] ||= (async () => {
    const bytes = new Uint8Array(await fetchFont(key));
    const face = new hb.Face(new hb.Blob(bytes)), font = new hb.Font(face), e = font.hExtents();
    loaded[key] = { key, bytes, face, font, upem: face.upem, asc: e.ascender / face.upem, desc: -e.descender / face.upem, paths: {}, uni: {}, has: {} };
  })().catch(e => { delete pending[key]; throw e; });
}

const MARK = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0610-\u061A]/;
const LTR = /[0-9\u0660-\u0669\u06F0-\u06F9A-Za-z\u00C0-\u024F]/;
const has = (f, ch) => f.has[ch] ??= f.font.nominalGlyph(ch.codePointAt(0)) != null && f.font.nominalGlyph(ch.codePointAt(0)) !== 0;

function runs(text, key) {
  const out = [];
  const chars = [...text];
  let cur = null;
  chars.forEach((ch, i) => {
    let ltr = LTR.test(ch);
    if (!ltr && cur?.ltr && /[.,:\/\- ]/.test(ch) && chars[i + 1] && LTR.test(chars[i + 1])) ltr = true;
    let f = key;
    if (MARK.test(ch) && cur) f = cur.f;
    else if (ch !== ' ' && !has(loaded[key], ch) && loaded['amiri-r'] && has(loaded['amiri-r'], ch)) f = 'amiri-r';
    if (cur && cur.ltr === ltr && cur.f === f) cur.t += ch;
    else out.push(cur = { t: ch, ltr, f });
  });
  return out;
}
const cache = new Map();
/** يرجع {w, gl:[[glyph,x,y,font]]} بوحدة em */
export function shape(text, key) {
  const id = key + '|' + text;
  let r = cache.get(id);
  if (r) return r;
  let x = 0; const gl = [];
  for (const run of runs(text, key).reverse()) {
    const f = loaded[run.f], b = new hb.Buffer();
    b.addText(run.t);
    b.setDirection(run.ltr ? hb.Direction.LTR : hb.Direction.RTL);
    b.setScript(run.ltr && /[A-Za-z]/.test(run.t) ? 'Latn' : 'Arab');
    b.setLanguage('ar');
    hb.shape(f.font, b);
    const inf = b.getGlyphInfos(), pos = b.getGlyphPositions();
    const cl = [...new Set(inf.map(g => g.cluster))].sort((a, c) => a - c);
    const seen = new Set();
    inf.forEach((g, i) => {
      const p = pos[i], u = f.upem;
      gl.push([g.codepoint, x + p.xOffset / u, p.yOffset / u, run.f]);
      x += p.xAdvance / u;
      if (!(g.codepoint in f.uni) && !seen.has(g.cluster)) {
        f.uni[g.codepoint] = run.t.slice(g.cluster, cl[cl.indexOf(g.cluster) + 1] ?? run.t.length);
      }
      seen.add(g.cluster);
    });
  }
  r = { w: x, gl, text };
  if (cache.size > 30000) cache.clear();
  cache.set(id, r);
  return r;
}
export function glyphPath(key, g) {
  const f = loaded[key];
  return f.paths[g] ??= new Path2D(f.font.glyphToPath(g));
}

// ---- الكشيدة: مدّ الحروف لتتساوى أطراف الأشطر ----
const DUAL = 'بتثجحخسشصضطظعغفقكلمنهيئـپچڤگکی';
const isL = ch => /[\u0621-\u064A\u066E-\u06D3]/.test(ch);
function spots(word) {
  if (/ل[\u064B-\u0652\u0670]*ل[\u064B-\u0652\u0670]*ه/.test(word)) return null;
  const L = [];
  [...word].forEach((ch, i) => { if (isL(ch)) L.push({ ch, i }); });
  let best = null;
  for (let k = 0; k < L.length - 1; k++) {
    const a = L[k].ch, b = L[k + 1].ch;
    if (!DUAL.includes(a) || b === 'ء' || (a === 'ل' && 'اأإآ'.includes(b)) || a === 'ل' && k === 1 && L[0].ch === 'ا') continue;
    let s = 1;
    if ('سشصض'.includes(a)) s = 6;
    else if (k === L.length - 2) s = 'دذةهركط'.includes(b) ? 5 : 'األ'.includes(b) ? 3.5 : 3;
    else if ('دذاكلطظ'.includes(b)) s = 3;
    if (k === 0 && L.length > 3) s -= 1.5;
    if (!best || s >= best.s) best = { s, at: L[k + 1].i };
  }
  return best;
}
const jc = new Map();
/** نص يملأ العرض المطلوب (em). يرجع {text, extra} والباقي يوزع على المسافات */
export function justify(text, key, target, mode) {
  const nat = shape(text, key).w;
  if (mode === 'none' || nat >= target || nat < target * .45) return { text, w: nat, ok: nat >= target * .985 };
  if (mode === 'space') return { text, w: nat, ok: true };
  const id = key + '|' + target.toFixed(3) + '|' + text;
  if (jc.has(id)) return jc.get(id);
  const words = text.split(' '), tw = shape('بـب', key).w - shape('بب', key).w || .2;
  const c = words.map((w, i) => ({ i, sp: spots(w), n: 0 })).filter(o => o.sp).sort((a, b) => b.sp.s - a.sp.s || b.i - a.i);
  const build = () => words.map((w, i) => { const o = c.find(q => q.i === i); if (!o?.n) return w; const h = [...w]; h.splice(o.sp.at, 0, 'ـ'.repeat(o.n)); return h.join(''); }).join(' ');
  const keep = Math.min(target - nat, (words.length - 1) * .06);
  let need = Math.floor((target - nat - keep) / tw), cap = Math.max(2, Math.ceil(.7 / tw));
  for (let n = 0; need > 0 && n < cap * 2; n++) for (const o of c) if (need > 0) { o.n++; need--; }
  let t = build(), w = shape(t, key).w;
  for (let g = 0; w > target && g < 40; g++) { const o = [...c].reverse().find(q => q.n) ; if (!o) break; o.n--; t = build(); w = shape(t, key).w; }
  const r = { text: t, w, ok: true };
  jc.set(id, r); return r;
}
