// محرك الصفحات: يحول الديوان إلى قائمة رسم واحدة تستخدمها المعاينة و PDF
import { shape, justify, loadFont, loaded } from './shape.js';
import { SIZES, DEFAULTS, empty } from './model.js';
const mm = 72 / 25.4;
export const digits = (n, k) => k === 'ar' ? String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(n);
export const pageSize = S => S.size === 'custom' ? [Math.min(60, Math.max(8, +S.cw || 17)) * 10 * mm, Math.min(80, Math.max(10, +S.ch || 24)) * 10 * mm] : (SIZES[S.size] || SIZES.w17).slice(1);
export const fontsFor = S => ['amiri-r', S.font + '-r', S.font + '-b', S.titleFont + '-b'];
export const ready = S => Promise.all(fontsFor({ ...DEFAULTS, ...S }).map(loadFont));

const star = (cx, cy, r, inner = .72, n = 8) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r * inner : r; p.push([i ? 'L' : 'M', cx + q * Math.cos(a), cy + q * Math.sin(a)]); } p.push(['Z']); return p; };
const box = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
const arch = (x, y, w, h) => { const c = x + w / 2, s = y + w * .62; return [['M', x, y + h], ['L', x, s], ['C', x, s - w * .3, c - w * .16, y + w * .16, c, y], ['C', c + w * .16, y + w * .16, x + w, s - w * .3, x + w, s], ['L', x + w, y + h], ['Z']]; };

function wrap(text, key, w) {
  const out = []; let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + word : word; if (cur && shape(t, key).w > w) { out.push(cur); cur = word; } else cur = t; }
  if (cur) out.push(cur); return out;
}

export function layout(D, poems, opt = {}) {
  const S = { ...DEFAULTS, ...D.set }, [W, H] = pageSize(S), R = S.font + '-r', B = S.font + '-b', T = S.titleFont + '-b', num = n => digits(n, S.digits);
  const pages = [], cap = m => Math.max(5, +m || 0) * mm;
  let M = { t: cap(S.mt), b: cap(S.mb), i: cap(S.mi), o: cap(S.mo) };
  // الترويسة ورقم الصفحة يحتاجان مكاناً مهما صغر الهامش
  const N0 = Math.max(8, S.fs * .66); if (S.header) M.t = Math.max(M.t, N0 * 1.3 + 24); if (S.pageNum !== 'none') M.b = Math.max(M.b, N0 * 1.5 + 18);
  if (M.i + M.o > W * .6) { const k = W * .6 / (M.i + M.o); M.i *= k; M.o *= k; }
  if (M.t + M.b > H * .6) { const k = H * .6 / (M.t + M.b); M.t *= k; M.b *= k; }
  const CW = W - M.i - M.o;
  let pg = null, y = 0, n = 0, head = '';
  const text = (p, t, key, size, x, base, color, align = 'c', fill = 0) => {
    const s = shape(t, key); if (align === 'c') size = Math.min(size, (p.kind === 'cover' ? W * .94 : CW) / (s.w || 1));   // كلمة أعرض من السطر
    const sp = fill ? t.split(' ').length - 1 : 0, w = s.w * size, add = sp && fill > w ? (fill - w) / sp : 0, full = w + add * sp;
    p.ops.push({ k: 't', s, size, color, x: align === 'c' ? x - full / 2 : align === 'r' ? x - full : x, y: base, add });
    return full;
  };
  const path = (p, d, fill, stroke, lw) => p.ops.push({ k: 'p', d, fill, stroke, lw });
  const orn = (p, cx, cy, r, c, kind = S.orn) => {
    if (kind === 'star') { path(p, star(cx, cy, r), c); path(p, star(cx, cy, r * .42), S.paper); for (const s of [-1, 1]) { path(p, box(s < 0 ? cx - r * 6 : cx + r * 1.8, cy - .3, r * 4.2, .6), c); } }
    else if (kind === 'three') for (const i of [-1, 0, 1]) path(p, star(cx + i * r * 2.8, cy, r * (i ? .55 : .8), .5, 4), c);
    else if (kind === 'rule') path(p, box(cx - CW * .12, cy - .4, CW * .24, .8), c);
  };
  const add = (kind, o = {}) => {
    const body = kind === 'body';
    if (kind !== 'cover') n++;
    const odd = n % 2 === 1, x0 = kind === 'cover' ? (W - CW) / 2 : !S.mirror ? M.o : odd ? M.o : M.i;   // تجليد عربي: الظهر يمين الصفحة الفردية
    pg = { w: W, h: H, n: kind === 'cover' ? 0 : n, kind, ops: [], notes: [], nh: 0, x0, links: [], head: o.head ?? head, plain: o.plain };
    pages.push(pg); y = M.t; return pg;
  };
  const bottom = () => H - M.b - (pg.nh ? pg.nh + 14 : 0);
  const NS = Math.max(8, S.fs * .66), NL = NS * 1.7;
  const noteLines = r => S.notes && r.n?.trim() ? wrap('(٩٩) ' + r.n.trim(), R, CW / NS) : null;

  const place = blocks => {
    for (let i = 0; i < blocks.length; i++) {
      let h = 0, nh = 0, j = i;
      do { const b = blocks[j]; h += b.h + (j > i ? b.gap || 0 : 0); if (b.note) nh += b.note.length * NL; } while (blocks[j].keep && ++j < blocks.length);
      const g = y <= M.t + .1 ? 0 : blocks[i].gap || 0;
      const lim = H - M.b - (pg.nh + nh ? pg.nh + nh + 14 : 0);
      if (y + g + h > lim && y > M.t + .1) { add('body'); if (blocks[i].drop) continue; }
      else y += g;
      const b = blocks[i];
      let mark = 0;
      if (b.note) { pg.notes.push(b.row); mark = pg.notes.length; pg.nh += b.note.length * NL; }
      b.draw(pg, pg.x0, y, mark); y += b.h;
    }
  };

  const poemBlocks = p => {
    const out = [], rows = p.rows.filter(r => !empty(r));
    const cx = x => x + CW / 2;
    const tl = wrap(p.title.trim() || 'بلا عنوان', T, CW * .92 / S.ts), th = S.ts * 1.6;
    tl.forEach((t, i) => out.push({ h: th, gap: i ? 0 : S.sg * 2.2, keep: true, draw: (g, x, yy) => { if (!i) { g.links.push({ poem: p.id, y: yy }); } text(g, t, T, S.ts, cx(x), yy + th * .68, S.accent); } }));
    const meta = S.meta ? [p.person, p.occ, p.meter && 'البحر: ' + p.meter, p.date].filter(Boolean).join('  ·  ') : '';
    if (meta) wrap(meta, R, CW * .9 / NS).forEach(t => out.push({ h: NS * 1.8, keep: true, draw: (g, x, yy) => text(g, t, R, NS, cx(x), yy + NS * 1.2, S.ink) }));
    out.push({ h: S.titleOrn ? S.fs * 1.7 : S.fs * .8, keep: true, draw: (g, x, yy) => S.titleOrn && orn(g, cx(x), yy + S.fs * .7, S.fs * .3, S.accent, S.orn === 'none' ? 'rule' : S.orn) });

    // مقاس موحد للأشطر داخل القصيدة
    const hem = rows.filter(r => r.t === 'pair').flatMap(r => [r.a, r.b]).map(s => (s || '').trim()).filter(Boolean);
    const max = hem.length ? Math.max(...hem.map(s => shape(s, R).w)) * 1.02 : 0;
    const VW = CW - S.fs * 1.6;   // هامش صغير يبقي أرقام الحواشي داخل الإطار
    let arr = S.arr, fs = S.fs, col = (VW - S.hg) / 2;
    const nw = S.num ? S.fs * 1.5 : 0; if (arr === 'side') col = (VW - S.hg - nw) / 2;
    if (arr === 'side' && max * fs > col) { const k = col / (max * fs); if (k >= .8) fs *= k; else arr = 'stair'; }
    if (arr !== 'side') { fs = Math.min(S.fs, VW * .8 / (max || 1)); col = Math.min(max * fs, VW * .8); } else col = Math.min(col, Math.max(max * fs, col * .8));
    const lh = fs * S.lh, base = lh * .5 + fs * .28;
    const hs = (g, t, right, w, yy) => { t = (t || '').trim(); if (!t) return; const j = justify(t, R, w / fs, S.just); text(g, j.text, R, fs, right, yy, S.ink, 'r', j.ok ? w : 0); };
    let vn = 0, runs = [], stanza = 0;
    rows.forEach((r, i) => {
      if (r.t === 'gap') { stanza = 0; if (i < rows.length - 1 && i) out.push({ h: S.orn === 'none' ? S.sg : S.sg + S.fs * .9, drop: true, draw: (g, x, yy) => orn(g, cx(x), yy + (S.sg + S.fs * .9) / 2, S.fs * .22, S.accent) }); return; }
      const note = noteLines(r); let blk;
      if (r.t === 'pair') {
        vn++; stanza++; const k = vn, side = arr === 'side', show = S.num && k % S.num === 0;
        blk = { h: side ? lh : lh * 1.86, gap: S.vg, note, row: r, draw: (g, x, yy, mark) => {
          const tot = side ? col * 2 + S.hg : arr === 'stair' ? Math.min(VW, col * 1.28) : col, rt = x + (CW - (side ? nw : 0)) / 2 + tot / 2, lf = rt - tot;
          let ly = yy + base;
          hs(g, r.a, rt, col, ly);
          if (!side) ly += lh * .86;
          hs(g, r.b, side ? rt - col - S.hg : arr === 'stair' ? lf + col : rt, col, ly);
          if (mark) text(g, '(' + num(mark) + ')', R, fs * .5, lf - 2, ly - fs * .38, S.accent, 'r');
          if (show) text(g, num(k), R, NS, Math.min(x + CW - 2, rt + nw), yy + base, S.accent, 'r');
        } };
        if (p.form === 'abudhiya' && stanza % 2 === 1 && rows[i + 1]?.t === 'pair') blk.keep = true;
        if (p.form === 'abudhiya' && stanza > 1 && stanza % 2 === 1) blk.gap = S.sg + S.vg;
        if (p.form === 'darmi' && stanza > 1) blk.gap = S.vg + S.sg * .6;
      } else {
        const ref = r.t === 'refrain', f = ref ? B : R, z = S.fs * (ref ? 1.06 : 1), l = wrap(r.a.trim(), f, CW / z), q = z * S.lh;
l.forEach((t, k) => { const end = k === l.length - 1; blk = { h: q, gap: k ? 0 : S.vg, note: end ? note : null, row: r, draw: (g, x, yy, mark) => { const by = yy + q * .5 + z * .28, w = text(g, t, f, z, cx(x), by, ref ? S.accent : S.ink); if (mark) text(g, '(' + num(mark) + ')', R, z * .5, cx(x) - w / 2 - 2, by - z * .38, S.accent, 'r'); } }; if (!end) { out.push(blk); runs.push(blk); } });   // السطر الطويل يلتف وقد يكمل في الصفحة التالية
      }
      out.push(blk); runs.push(blk);
    });
    if (runs.length > 1) runs[0].keep = true;                       // العنوان لا ينفصل عن أول بيتين
    if (runs.length > 3) runs.at(-2).keep = true;                   // لا يبقى بيت وحيد في آخر صفحة
    return out;
  };
  const prose = (title, body) => {
    add('body', { head: title }); head = title;
    const fs = S.fs * .92, q = fs * 1.95, b = [{ h: S.ts * 2.6, keep: true, draw: (g, x, yy) => text(g, title, T, S.ts, x + CW / 2, yy + S.ts * 1.1, S.accent) }];
    for (const para of body.split(/\n+/).map(s => s.trim()).filter(Boolean)) {
      const l = wrap(para, R, CW / fs);
      l.forEach((t, i) => b.push({ h: q, gap: i ? 0 : fs * .5, draw: (g, x, yy) => text(g, t, R, fs, x + CW, yy + q * .65, S.ink, 'r', i < l.length - 1 ? CW : 0) }));
    }
    place(b);
  };
  const centered = (t, key, size, color, at, maxW = .8) => {
    let l, q; for (; ; size *= .92) { l = t.split('\n').flatMap(s => wrap(s, key, CW * maxW / size)); q = size * 1.7; if (l.length * q <= H * .55 || size < 7) break; }
    let yy = H * at - l.length * q / 2;
    for (const s of l) { text(pg, s, key, size, pg.x0 + CW / 2, yy + q * .68, color); yy += q; }
    return yy;
  };

  // ---- الغلاف ----
  const cover = () => {
    add('cover', { plain: true }); const bg = S.coverBg, ink = S.coverInk, c = W / 2, u = Math.min(W, H * .72);
    path(pg, box(0, 0, W, H), bg);
    const fit = (t, w, big, lines) => { let z = big, l; for (; z > 12; z *= .93) { l = wrap(t, T, w / z); if (l.length <= lines && l.every(s => shape(s, T).w * z <= w)) break; } return [z, l]; };
    const title = (w, big, cy, col) => { const [z, l] = fit(D.title.trim() || 'ديوان', w, big, 3), q = z * 1.5; let yy = cy - l.length * q / 2; for (const s of l) { text(pg, s, T, z, c, yy + q * .7, col); yy += q; } return yy; };
    const small = (t, size, yy, w, col) => { for (const s of wrap(t, R, w / size)) { text(pg, s, R, size, c, yy + size, col); yy += size * 1.6; } return yy; };
    if (S.cover === 'arch') {
      const w = W * .76, x = c - w / 2, top = H * .1, h = H * .72;
      path(pg, arch(x - 9, top - 14, w + 18, h + 14), null, ink, .8);
      path(pg, arch(x, top, w, h), S.accent);
      path(pg, star(c, top + w * .5, w * .1), ink); path(pg, star(c, top + w * .5, w * .06), S.accent); path(pg, star(c, top + w * .5, w * .03), ink);
      const e = title(w * .82, u * .15, top + h * .58, ink);
      if (D.sub) small(D.sub, u * .034, e + 4, w * .8, ink);
      if (D.poet) small(D.poet, u * .058, H * .875, W * .8, ink);
    } else if (S.cover === 'medal') {
      const m = u * .055; path(pg, box(m, m, W - 2 * m, H - 2 * m), null, ink, 1.6); path(pg, box(m + 6, m + 6, W - 2 * m - 12, H - 2 * m - 12), null, ink, .5);
      const r = u * .39, cy = H * .43;
      path(pg, star(c, cy, r, .84, 16), ink); path(pg, star(c, cy, r * .93, .84, 16), S.accent); path(pg, star(c, cy, r * .8, .9, 16), null, ink, .8);
      const e = title(r * 1.25, u * .13, cy, ink);
      if (D.sub) small(D.sub, u * .034, H * .43 + r + u * .05, W * .7, ink);
      if (D.poet) small(D.poet, u * .058, H * .83, W * .75, ink);
    } else {
      path(pg, box(0, H * .7, W, H * .3), S.accent);
      const e = title(W * .8, u * .17, H * .36, ink); if (D.sub) small(D.sub, u * .036, e + 6, W * .75, ink);
      if (D.poet) small(D.poet, u * .062, H * .82, W * .8, S.paper);
    }
  };

  const babs = [{ id: '', title: '' }, ...(D.babs || [])], known = new Set(babs.map(b => b.id));
  const sorted = babs.map(b => ({ ...b, poems: poems.filter(p => (known.has(p.bab) ? p.bab : '') === b.id && p.rows.some(r => !empty(r) && r.t !== 'gap')).sort((a, c) => a.ord - c.ord) }));
  const whole = !opt.only, list = sorted.map(b => ({ ...b, poems: b.poems.filter(p => whole || opt.only.includes(p.id)) })).filter(b => b.poems.length);
  const TOCH = S.fs * 2, entries = [];
  for (const b of list) { if (b.title) entries.push({ bab: b.id, t: b.title }); for (const p of b.poems) entries.push({ poem: p.id, t: p.title.trim() || 'بلا عنوان' }); }
  let tocAt = -1;
  const tocPages = () => {
    tocAt = pages.length; let i = 0; head = 'الفهرس';
    do { add('body', { head: 'الفهرس' }); if (!i) y += S.ts * 2.6; const from = i; while (i < entries.length && (y + TOCH <= H - M.b || i === from)) { y += TOCH; i++; } pg.toc = [from, i]; } while (i < entries.length);
  };
  if (whole) {
    if (S.cover !== 'none') cover();
    if (D.ded?.trim()) { add('body', { plain: true }); centered(D.ded.trim(), R, S.fs * 1.15, S.ink, .42, .75); orn(pg, pg.x0 + CW / 2, H * .62, S.fs * .3, S.accent); }
    if (S.toc === 'start' && entries.length) tocPages();
    if (D.intro?.trim()) prose('المقدمة', D.intro);
  }
  let first = true;
  for (const b of list) {
    head = b.title || D.title;
    if (whole && b.title) {
      add('body', { plain: true }); pg.links.push({ bab: b.id, y: 0 });
      centered(b.title, T, S.ts * 1.7, S.accent, .42); orn(pg, pg.x0 + CW / 2, H * .55, S.fs * .45, S.accent, S.orn === 'none' ? 'rule' : S.orn); first = true;
    }
    for (const p of b.poems) { if (first || S.newPage) add('body'); first = false; place(poemBlocks(p)); }
  }
  if (whole && S.toc === 'end' && entries.length) tocPages();
  if (!pages.length) add('body', { plain: true });

  // ---- اللمسات الأخيرة: فهرس، حواشٍ، ترويسة، إطار، ترقيم ----
  const at = {}; pages.forEach((p, i) => p.links.forEach(l => { at[l.poem || 'b' + l.bab] = { i, n: p.n, y: l.y }; }));
  for (const p of pages) {
    if (p.kind === 'cover') continue;
    const own = p.ops; p.ops = [];
    if (S.paper.toLowerCase() !== '#ffffff') path(p, box(0, 0, W, H), S.paper);
    const c = p.x0 + CW / 2, fx = p.x0 - 10 * (M.o > 24 ? 1 : .4), fw = CW + (p.x0 - fx) * 2, fy = M.t - 14, fh = H - M.t - M.b + 26;
    if (S.frame === 'line' || S.frame === 'double') path(p, box(fx, fy, fw, fh), null, S.accent, .7);
    if (S.frame === 'double') path(p, box(fx - 3.5, fy - 3.5, fw + 7, fh + 7), null, S.accent, 1.5);
    if (S.frame === 'corner') for (const [a, b] of [[fx, fy], [fx + fw, fy], [fx, fy + fh], [fx + fw, fy + fh]]) path(p, star(a, b, 6), S.accent);
    if (S.header && !p.plain && p.head) text(p, p.head, R, NS * .95, c, M.t - 14 - Math.min(9, M.t * .16), S.accent);
    if (S.pageNum !== 'none' && !p.plain) {
      const by = H - M.b + 12 + Math.min(NS * 1.5, M.b * .4);
      if (S.pageNum === 'bottom') text(p, num(p.n), R, NS * 1.1, c, by, S.ink);
      else { const rightOut = S.mirror ? p.n % 2 === 0 : true; text(p, num(p.n), R, NS * 1.1, rightOut ? p.x0 + CW : p.x0, by, S.ink, rightOut ? 'r' : 'l'); }
    }
    if (p.toc) {
      let yy = M.t; if (p.toc[0] === 0) { text(p, 'الفهرس', T, S.ts, c, yy + S.ts * 1.1, S.accent); yy += S.ts * 2.6; }
      for (const e of entries.slice(...p.toc)) {
        const to = at[e.poem || 'b' + e.bab], by = yy + TOCH * .66, z = e.bab ? S.fs * .95 : S.fs * .85, ind = e.bab ? 0 : 14, nw = to ? text(p, num(to.n), R, S.fs * .8, p.x0, by, S.ink, 'l') : 0;
        let t = e.t; while (shape(t, e.bab ? B : R).w * z > CW - nw - ind - 20 && t.includes(' ')) t = t.slice(0, t.lastIndexOf(' ')); if (t !== e.t) t += '…';
        const w = text(p, t, e.bab ? B : R, z, p.x0 + CW - ind, by, e.bab ? S.accent : S.ink, 'r');
        for (let d = p.x0 + nw + 8; d < p.x0 + CW - ind - w - 8; d += 5) path(p, box(d, by - 1.2, .9, .9), S.ink);
        if (to) p.links.push({ rect: [p.x0, yy, CW, TOCH], to }); yy += TOCH;
      }
    }
    p.ops.push(...own);
    if (p.notes.length) {
      let yy = H - M.b - p.nh; path(p, box(p.x0 + CW * .62, yy - 7, CW * .38, .6), S.accent);
      p.notes.forEach((r, i) => wrap(`(${num(i + 1)}) ` + r.n.trim(), R, CW / NS).forEach(t => { text(p, t, R, NS, p.x0 + CW, yy + NL * .68, S.ink, 'r'); yy += NL; }));
    }
  }
  return { pages, S, W, H, outline: entries.map(e => ({ t: e.t, bab: !!e.bab, ...at[e.poem || 'b' + e.bab] })).filter(e => e.i != null) };
}
export { loaded };
