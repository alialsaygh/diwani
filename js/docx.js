// تصدير الديوان إلى Word ثم استيراده بعد التعديل
import { FONTS, loaded } from './shape.js';
import { pageSize } from './layout.js';
import { DEFAULTS, FORMS, pair, single, refrain, gap, tidy, splitPair, guess, parseText, uid, empty } from './model.js';

// ---- ZIP ----
const T = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const pipe = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
export async function zip(files) {
  const parts = [], dir = []; let pos = 0; const e = new TextEncoder();
  for (const [name, txt] of Object.entries(files)) {
    const n = e.encode(name), raw = typeof txt === 'string' ? e.encode(txt) : txt, z = await pipe(raw, new CompressionStream('deflate-raw'));
    const h = new DataView(new ArrayBuffer(26)); [20, 0x800, 8, 0, 0x5A21].forEach((v, i) => h.setUint16(i * 2, v, true)); h.setUint32(10, crc(raw), true); h.setUint32(14, z.length, true); h.setUint32(18, raw.length, true); h.setUint16(22, n.length, true);
    const hb = new Uint8Array(h.buffer);
    parts.push(new Uint8Array([80, 75, 3, 4]), hb, n, z);
    const t = new DataView(new ArrayBuffer(14)); t.setUint32(10, pos, true);
    dir.push(new Uint8Array([80, 75, 1, 2, 20, 0]), hb, new Uint8Array(t.buffer), n); pos += 30 + n.length + z.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), c = Object.keys(files).length, d = new DataView(new ArrayBuffer(22));
  d.setUint32(0, 0x06054b50, true); d.setUint16(8, c, true); d.setUint16(10, c, true); d.setUint32(12, size, true); d.setUint32(16, pos, true);
  return new Blob([...parts, ...dir, d.buffer]);
}
export async function unzip(buf, want) {
  const d = new DataView(buf), out = {}; let e = buf.byteLength - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('هذا ليس ملف Word بصيغة ‎.docx');
  let p = d.getUint32(e + 16, true);
  for (let i = d.getUint16(e + 10, true); i--;) {
    const m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), o = d.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (want.includes(name)) {
      if (us > 80e6) throw new Error('الملف كبير جداً');
      const s = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true), raw = new Uint8Array(buf, s, cs);
      out[name] = new TextDecoder().decode(m ? await pipe(raw, new DecompressionStream('deflate-raw')) : raw);
    }
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return out;
}

// ---- التصدير ----
const x = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const run = (t, pr = '') => `<w:r><w:rPr>${pr}<w:rtl/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
const META = [['person', 'في'], ['occ', 'المناسبة'], ['meter', 'البحر'], ['rhyme', 'القافية'], ['date', 'التاريخ']];

export async function makeDocx(D, poems) {
  const S = { ...DEFAULTS, ...D.set }, [W, H] = pageSize(S).map(v => Math.round(v * 20)), mm = v => Math.round(Math.max(5, +v || 0) * 56.693), CW = W - mm(S.mi) - mm(S.mo);
  const font = FONTS[S.font].word, tf = FONTS[S.titleFont].word, ac = S.accent.slice(1), ink = S.ink.slice(1), hp = v => Math.round(v * 2);
  const notes = []; let bm = 0;
  const p = (st, inner, extra = '') => `<w:p><w:pPr><w:pStyle w:val="${st}"/>${extra}</w:pPr>${inner}</w:p>`;
  const mark = (name, inner) => { const i = ++bm; return `<w:bookmarkStart w:id="${i}" w:name="${x(name)}"/>${inner}<w:bookmarkEnd w:id="${i}"/>`; };
  const note = r => r.n?.trim() ? (notes.push(r.n.trim()), `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/><w:rtl/></w:rPr><w:footnoteReference w:id="${notes.length}"/></w:r>`) : '';
  const cell = (t, w, extra = '') => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${p('DwVerse', run(t) + extra)}</w:tc>`;
  const table = rs => { const g = Math.round(CW * .06), c = Math.floor((CW - g) / 2); return `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${CW}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${c}"/><w:gridCol w:w="${g}"/><w:gridCol w:w="${c}"/></w:tblGrid>${rs.map(r => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(r.a, c)}${cell('', g)}${cell(r.b, c, note(r))}</w:tr>`).join('')}</w:tbl>`; };
  const body = [p('Title', mark('dw_' + D.id, run(D.title || 'ديوان')))];
  if (D.sub) body.push(p('Subtitle', run(D.sub))); if (D.poet) body.push(p('DwPoet', run(D.poet)));
  for (const s of (D.ded || '').split('\n').filter(s => s.trim())) body.push(p('DwDedication', run(s)));
  if (D.intro?.trim()) { body.push(p('DwIntroTitle', run('المقدمة'))); for (const s of D.intro.split('\n').filter(s => s.trim())) body.push(p('DwIntro', run(s))); }
  const known = new Set((D.babs || []).map(b => b.id));
  for (const b of [{ id: '' }, ...(D.babs || [])]) {
    const ps = poems.filter(q => (known.has(q.bab) ? q.bab : '') === b.id).sort((a, c) => a.ord - c.ord);
    if (b.id) body.push(p('Heading1', mark('bab_' + b.id, run(b.title))));
    ps.forEach((q, i) => {
      body.push(p('Heading2', mark('po_' + q.id, run(q.title || 'بلا عنوان')), i ? '<w:pageBreakBefore/>' : ''));
      const m = [['الشكل', FORMS[q.form]?.name], ...META.map(([k, l]) => [l, q[k]])].filter(a => a[1]); body.push(p('DwMeta', run(m.map(a => a.join(': ')).join(' | '))));
      let hold = []; const flush = () => { if (hold.length) { body.push(table(hold)); hold = []; } };
      q.rows.filter(r => !empty(r)).forEach(r => { if (r.t === 'pair') { hold.push(r); return; } flush(); body.push(r.t === 'gap' ? p('DwBreak', run('❖')) : p(r.t === 'refrain' ? 'DwRefrain' : 'DwSingle', run(r.a) + note(r))); });
      if (hold.length) { flush(); body.push('<w:p><w:pPr><w:pStyle w:val="DwEnd"/></w:pPr></w:p>'); }
    });
  }
  const st = (id, name, ppr, sz, o = {}) => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"${id.startsWith('Dw') ? ' w:customStyle="1"' : ''}><w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${o.t ? `<w:rFonts w:ascii="${tf}" w:hAnsi="${tf}" w:cs="${tf}"/>` : ''}${o.b ? '<w:b/><w:bCs/>' : ''}${o.c ? `<w:color w:val="${o.c}"/>` : ''}<w:sz w:val="${hp(sz)}"/><w:szCs w:val="${hp(sz)}"/></w:rPr></w:style>`;
  const c = '<w:jc w:val="center"/>', sp = (a, b) => `<w:spacing w:before="${a}" w:after="${b}"/>`;
  const styles = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/><w:color w:val="${ink}"/><w:lang w:val="ar-SA" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>`
    + st('Normal', 'Normal', '<w:bidi/>', S.fs) + st('Title', 'Title', '<w:pageBreakBefore w:val="0"/>' + sp(3600, 240) + c, S.ts * 2, { t: 1, b: 1, c: ac }) + st('Subtitle', 'Subtitle', sp(0, 480) + c, S.fs) + st('DwPoet', 'اسم الشاعر', sp(600, 600) + c, S.ts, { c: ac })
    + st('DwDedication', 'إهداء', sp(120, 120) + c, S.fs * 1.1) + st('DwIntroTitle', 'عنوان المقدمة', '<w:pageBreakBefore/>' + sp(0, 240) + c, S.ts, { t: 1, b: 1, c: ac }) + st('DwIntro', 'مقدمة', sp(0, 160) + '<w:jc w:val="both"/>', S.fs * .92)
    + st('Heading1', 'heading 1', '<w:keepNext/><w:pageBreakBefore/>' + sp(480, 480) + c + '<w:outlineLvl w:val="0"/>', S.ts * 1.5, { t: 1, b: 1, c: ac }) + st('Heading2', 'heading 2', '<w:keepNext/>' + sp(360, 80) + c + '<w:outlineLvl w:val="1"/>', S.ts, { t: 1, b: 1, c: ac })
    + st('DwMeta', 'بيانات القصيدة', '<w:keepNext/>' + sp(0, 280) + c, S.fs * .66) + st('DwVerse', 'شطر', sp(40, 40) + (S.just === 'kashida' ? '<w:jc w:val="mediumKashida"/>' : '<w:jc w:val="left"/>'), S.fs) + st('DwSingle', 'سطر مفرد', sp(60, 60) + c, S.fs) + st('DwRefrain', 'ردّة', sp(100, 100) + c, S.fs * 1.06, { b: 1, c: ac }) + st('DwBreak', 'فاصل مقاطع', sp(120, 120) + c, S.fs * .8, { c: ac }) + st('DwEnd', 'نهاية القصيدة', '<w:spacing w:before="0" w:after="0"/>', 4) + st('FootnoteText', 'footnote text', '', S.fs * .66)
    + '<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style></w:styles>';
  const foot = `${HEAD}<w:footnotes ${NS}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>${notes.map((t, i) => `<w:footnote w:id="${i + 1}">${p('FootnoteText', '<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/><w:rtl/></w:rPr><w:footnoteRef/></w:r>' + run(' ' + t))}</w:footnote>`).join('')}</w:footnotes>`;
  const doc = `${HEAD}<w:document ${NS}><w:body>${body.join('')}<w:sectPr><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="${W}" w:h="${H}"/><w:pgMar w:top="${mm(S.mt)}" w:right="${mm(S.mi)}" w:bottom="${mm(S.mb)}" w:left="${mm(S.mo)}" w:header="400" w:footer="500" w:gutter="0"/><w:titlePg/><w:bidi/></w:sectPr></w:body></w:document>`;
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  // تضمين الخطوط داخل الملف (تشويش ODTTF المعتمد في Word) حتى يظهر الديوان بخطه دون تثبيت
  const emb = {}, ff = [[font, S.font + '-r', 'Regular'], [font, S.font + '-b', 'Bold'], [tf, S.titleFont + '-b', 'Bold']].filter((a, i, l) => loaded[a[1]] && l.findIndex(b => b[1] === a[1]) === i).map((a, i) => {
    const guid = `D1A4A0B${i}-7C3E-4F21-9B5A-0F6E2C8D4A1${i}`, key = guid.replace(/-/g, '').match(/../g).map(h => parseInt(h, 16)).reverse(), b = loaded[a[1]].bytes.slice();
    for (let k = 0; k < 32; k++) b[k] ^= key[k % 16]; emb[`word/fonts/font${i + 1}.odttf`] = b; return { n: a[0], s: a[2], i: i + 1, guid };
  });
  const names = [...new Set(ff.map(a => a.n))];
  const out = await zip({
    ...emb,
    'word/fontTable.xml': `${HEAD}<w:fonts ${NS}>${names.map(n => `<w:font w:name="${n}"><w:charset w:val="B2"/>${ff.filter(a => a.n === n).map(a => `<w:embed${a.s} r:id="rId${a.i}" w:fontKey="{${a.guid}}"/>`).join('')}</w:font>`).join('')}</w:fonts>`,
    'word/_rels/fontTable.xml.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${ff.map(a => `<Relationship Id="rId${a.i}" Type="${R}/font" Target="fonts/font${a.i}.odttf"/>`).join('')}</Relationships>`,
    '[Content_Types].xml': `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>${[['fontTable', 'fontTable'], ['document', 'document.main'], ['styles', 'styles'], ['footnotes', 'footnotes'], ['footer1', 'footer'], ['settings', 'settings']].map(a => `<Override PartName="/word/${a[0]}.xml" ContentType="${CT}${a[1]}+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${[['styles', 1], ['footnotes', 2], ['settings', 3], ['footer', 4], ['fontTable', 5]].map(([t, i]) => `<Relationship Id="rId${i}" Type="${R}/${t}" Target="${t === 'footer' ? 'footer1' : t}.xml"/>`).join('')}</Relationships>`,
    'word/document.xml': doc, 'word/styles.xml': styles, 'word/footnotes.xml': foot,
    'word/settings.xml': `${HEAD}<w:settings ${NS}><w:embedTrueTypeFonts/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
    'word/footer1.xml': `${HEAD}<w:ftr ${NS}><w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`
  });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

// ---- الاستيراد ----
const kids = (n, name) => [...n.childNodes].filter(c => c.nodeType === 1 && (!name || c.localName === name));
const val = n => n && (n.getAttribute('w:val') ?? n.getAttribute('val'));
const first = (n, ...path) => path.reduce((c, k) => c && kids(c, k)[0], n);
export async function readDocx(buf) {
  const f = await unzip(buf, ['word/document.xml', 'word/styles.xml', 'word/footnotes.xml']);
  if (!f['word/document.xml']) throw new Error('هذا ليس ملف Word بصيغة ‎.docx');
  const xml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('الملف تالف'); return d.documentElement; };
  const lvl = {}, fn = {};
  if (f['word/styles.xml']) for (const s of kids(xml(f['word/styles.xml']), 'style')) {
    const id = s.getAttribute('w:styleId'), nm = (val(first(s, 'name')) || '').toLowerCase(), o = val(first(s, 'pPr', 'outlineLvl')), h = /^heading (\d)/.exec(nm);
    lvl[id] = nm === 'title' ? 'title' : nm === 'subtitle' ? 'sub' : h ? +h[1] : o != null && +o < 9 ? +o + 1 : null;
  }
  const inline = (n, o) => {
    for (const c of kids(n)) {
      if (['del', 'moveFrom', 'pPr', 'rPr', 'instrText', 'delText'].includes(c.localName)) continue;
      if (c.localName === 't') o.t += c.textContent; else if (c.localName === 'tab') o.t += '\t'; else if (c.localName === 'br' || c.localName === 'cr') o.t += c.getAttribute('w:type') === 'page' ? '' : '\n';
      else if (c.localName === 'footnoteReference') o.n = c.getAttribute('w:id'); else if (c.localName === 'bookmarkStart') { const b = c.getAttribute('w:name') || ''; if (/^(dw|bab|po)_/.test(b)) o.id = b; }
      else if (c.localName === 'AlternateContent') { const q = first(c, 'Choice'); if (q) inline(q, o); }
      else { if (c.localName === 'r' && kids(c, 't').some(t => t.textContent.trim()) && !(first(c, 'rPr', 'b') || first(c, 'rPr', 'bCs'))) o.plain = true; inline(c, o); }
    } return o;
  };
  if (f['word/footnotes.xml']) for (const n of kids(xml(f['word/footnotes.xml']), 'footnote')) if (!n.getAttribute('w:type')) fn[n.getAttribute('w:id')] = tidy(kids(n, 'p').map(q => inline(q, { t: '' }).t).join(' '));
  const items = [];
  const walk = n => {
    for (const c of kids(n)) {
      if (c.localName === 'p') { const o = inline(c, { t: '' }), st = val(first(c, 'pPr', 'pStyle')) || '', ol = val(first(c, 'pPr', 'outlineLvl')); items.push({ k: 'p', st, lv: lvl[st] ?? (ol != null && +ol < 9 ? +ol + 1 : null), ...o, note: fn[o.n] || '' }); }
      else if (c.localName === 'tbl') {
        const bidi = first(c, 'tblPr', 'bidiVisual'), on = bidi && !['0', 'false'].includes(val(bidi)); items.push({ k: 'tbl' });
        for (const tr of kids(c, 'tr')) { let note = ''; let cs = kids(tr, 'tc').map(tc => { const ps = [...tc.getElementsByTagName('w:p')].map(q => inline(q, { t: '' })); ps.forEach(q => { if (q.n) note = [note, fn[q.n]].filter(Boolean).join(' '); }); return ps.map(q => q.t.trim()).filter(Boolean); }); if (!on) cs.reverse(); items.push({ k: 'tr', cs, note }); }
      } else if (['sdt', 'sdtContent', 'ins', 'moveTo', 'customXml'].includes(c.localName)) walk(c);
    }
  };
  walk(first(xml(f['word/document.xml']), 'body'));
  return build(items);
}
function build(items) {
  const R = { id: '', title: '', sub: '', poet: '', ded: [], intro: [], babs: [], poems: [] }; let po = null, bab = '', buf = [];
  const heads = items.some(i => i.lv === 1 || i.lv === 2), two = items.some(i => i.lv === 2), ours = items.some(i => /^(dw|po)_/.test(i.id || ''));
  const flush = () => { const t = buf.join('\n'); buf = []; if (t.trim()) { open(); const m = guess(t); po.rows.push(...parseText(t, m)); } };
  const open = (title = '', id = '') => { if (title || !po) { po = { id, title, bab, rows: [] }; R.poems.push(po); } };
  const isTitle = (it, nx) => { const s = tidy(it.t); return !heads && s && s.length < 60 && !splitPair(it.t) && !it.t.includes('\n') && !it.plain && nx && (nx.k === 'tbl' || tidy(nx.t || '')); };
  items.forEach((it, i) => {
    if (it.k === 'tbl') return;
    if (it.k === 'tr') {
      flush(); open(); const c = it.cs.filter(a => a.length && !/^[*\s.…=❖✽٭-]+$/.test(a.join('')));
      if (c.length === 2 && c[0].length === c[1].length) c[0].forEach((a, k) => po.rows.push(pair(tidy(a), tidy(c[1][k])))); else if (c.length >= 2) po.rows.push(pair(tidy(c[0].join(' ')), tidy(c.slice(1).flat().join(' ')))); else if (c.length) { const p = it.cs.findIndex(a => a.length); po.rows.push(it.cs.length > 1 ? (p === 0 ? pair(tidy(c[0].join(' ')), '') : pair('', tidy(c[0].join(' ')))) : single(tidy(c[0].join(' ')))); }
      if (it.note && po.rows.length) po.rows.at(-1).n = it.note; return;
    }
    const t = tidy(it.t), bid = it.id || '';
    if (it.st === 'DwEnd') return;
    if (bid.startsWith('dw_') && t) { flush(); R.id = bid.slice(3); R.title = t; return; }
    if (it.lv === 'title' && t) { flush(); R.title ||= t; return; }
    if (it.lv === 'sub' && t) { R.sub = t; return; }
    if (it.st === 'DwPoet') { if (t) R.poet = t; return; }
    if (it.st === 'DwDedication') { if (t) R.ded.push(t); return; }
    if (it.st === 'DwIntroTitle') return;
    if (it.st === 'DwIntro') { if (t) R.intro.push(t); return; }
    if (typeof it.lv === 'number' && t) {
      flush(); const asBab = it.lv === 1 && two;
      if (asBab) { bab = bid.startsWith('bab_') ? bid.slice(4) : uid(); R.babs.push({ id: bab, title: t }); po = null; } else open(t, bid.startsWith('po_') ? bid.slice(3) : '');
      return;
    }
    if (it.st === 'DwMeta' && po) { for (const s of t.split('|')) { const [k, ...v] = s.split(':'), w = v.join(':').trim(); if (!w) continue; if (k.trim() === 'الشكل') po.form = Object.keys(FORMS).find(q => FORMS[q].name === w); const m = META.find(q => q[1] === k.trim()); if (m) po[m[0]] = w; } po.meta = true; return; }
    if (it.st === 'DwBreak') { flush(); open(); if (po.rows.length && po.rows.at(-1).t !== 'gap') po.rows.push(gap()); return; }
    if ((it.st === 'DwRefrain' || it.st === 'DwSingle') && t) { flush(); open(); po.rows.push({ ...(it.st === 'DwRefrain' ? refrain(t) : single(t)), ...(it.note ? { n: it.note } : {}) }); return; }
    if (isTitle(it, items[i + 1])) { flush(); open(t); return; }
    if (it.note) { flush(); open(); po.rows.push({ ...(splitPair(it.t) || single(t)), n: it.note }); return; }
    if (ours && t) { flush(); open(); po.rows.push(...it.t.split('\n').filter(s => s.trim()).map(s => splitPair(s) || single(tidy(s)))); return; }
    buf.push(it.t);
  });
  flush();
  R.poems = R.poems.filter(p => p.title || p.rows.length).map(p => { while (p.rows.at(-1)?.t === 'gap') p.rows.pop(); const f = t => p.rows.some(r => r.t === t); return { ...p, title: p.title || 'بلا عنوان', form: p.form || (f('refrain') ? 'latmiya' : f('pair') ? 'amudi' : 'hurr') }; });
  R.ded = R.ded.join('\n'); R.intro = R.intro.join('\n');
  return R;
}
