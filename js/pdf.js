// كاتب PDF: خطوط مضمّنة، نص قابل للنسخ، فهرس تفاعلي
import { loaded } from './shape.js';
const enc = new TextEncoder(), N = n => (Math.round(n * 1000) / 1000).toString();
const deflate = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
const u16 = s => { let h = ''; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0'); return h.toUpperCase(); };
const str = s => `<FEFF${u16(s)}>`, hex = g => g.toString(16).padStart(4, '0').toUpperCase();
const rgb = c => [1, 3, 5].map(i => N(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');

export async function makePDF(L, info) {
  const objs = [], put = (o, i) => { if (i == null) { objs.push(o); return objs.length; } objs[i - 1] = o; return i; }, hold = () => put(null);
  const stream = async (data, dict = '') => { const z = await deflate(typeof data === 'string' ? enc.encode(data) : data); return { d: `<<${dict}/Filter/FlateDecode/Length ${z.length}>>`, z }; };
  const cat = hold(), tree = hold(), fonts = {}, used = {};
  const fid = k => (fonts[k] ||= { n: 'F' + (Object.keys(fonts).length + 1), id: hold() }).n;
  const pid = L.pages.map(() => hold()), res = hold();
  for (let i = 0; i < L.pages.length; i++) {
    const p = L.pages[i], H = p.h, o = []; let col = '';
    const paint = c => { if (c !== col) { o.push(rgb(c) + ' rg'); col = c; } };
    for (const q of p.ops) {
      if (q.k === 'p') {
        if (q.fill) paint(q.fill); if (q.stroke) o.push(rgb(q.stroke) + ' RG ' + N(q.lw || 1) + ' w');
        for (const [c, ...a] of q.d) o.push(c === 'Z' ? 'h' : a.map((v, j) => N(j % 2 ? H - v : v)).join(' ') + (c === 'M' ? ' m' : c === 'L' ? ' l' : ' c'));
        o.push(q.fill ? 'f' : 'S');
      } else {
        paint(q.color); o.push("BT"); let f = '';
        glyphs(q, (g, x, y, k) => { if (k !== f) { o.push(`/${fid(k)} ${N(q.size)} Tf`); f = k; } (used[k] ||= new Set()).add(g); o.push(`1 0 0 1 ${N(x)} ${N(H - y)} Tm <${hex(g)}> Tj`); });
        o.push("ET");
      }
    }
    const an = p.links.filter(l => l.rect).map(l => put(`<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${N(l.rect[0])} ${N(H - l.rect[1] - l.rect[3])} ${N(l.rect[0] + l.rect[2])} ${N(H - l.rect[1])}]/Dest[${pid[l.to.i]} 0 R/XYZ null ${N(H - l.to.y + 10)} null]>>`));
    const c = put(await stream(o.join('\n')));
    put(`<</Type/Page/Parent ${tree} 0 R/MediaBox[0 0 ${N(p.w)} ${N(H)}]/Resources ${res} 0 R/Contents ${c} 0 R${an.length ? `/Annots[${an.map(a => a + ' 0 R').join(' ')}]` : ''}>>`, pid[i]);
  }
  for (const [k, f] of Object.entries(fonts)) {
    const F = loaded[k], u = 1000 / F.upem, gs = [...used[k]].sort((a, b) => a - b), nm = 'DWN' + 'ABCDEFGHIJ'[+f.n.slice(1) % 10] + 'AA+' + k.replace('-', '');
    const file = put(await stream(F.bytes, `/Length1 ${F.bytes.length}`));
    const desc = put(`<</Type/FontDescriptor/FontName/${nm}/Flags 4/FontBBox[-1000 -1000 3000 2000]/ItalicAngle 0/Ascent ${N(F.asc * 1000)}/Descent ${N(-F.desc * 1000)}/CapHeight 700/StemV 80/FontFile2 ${file} 0 R>>`);
    const cid = put(`<</Type/Font/Subtype/CIDFontType2/BaseFont/${nm}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${desc} 0 R/CIDToGIDMap/Identity/DW 0/W[${gs.map(g => `${g}[${N(F.font.glyphHAdvance(g) * u)}]`).join('')}]>>`);
    const m = gs.filter(g => F.uni[g]), parts = [];
    for (let i = 0; i < m.length; i += 100) { const s = m.slice(i, i + 100); parts.push(`${s.length} beginbfchar\n${s.map(g => `<${hex(g)}><${u16(F.uni[g])}>`).join('\n')}\nendbfchar`); }
    const tu = put(await stream(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def /CMapType 2 def 1 begincodespacerange <0000><FFFF> endcodespacerange\n${parts.join('\n')}\nendcmap end end`));
    put(`<</Type/Font/Subtype/Type0/BaseFont/${nm}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${tu} 0 R>>`, f.id);
  }
  put(`<</Font<<${Object.values(fonts).map(f => `/${f.n} ${f.id} 0 R`).join('')}>>>>`, res);
  put(`<</Type/Pages/Count ${pid.length}/Kids[${pid.map(i => i + ' 0 R').join(' ')}]>>`, tree);
  let out = '';
  if (L.outline.length > 1) {
    const root = hold(), it = L.outline.map(() => hold());
    L.outline.forEach((e, i) => put(`<</Title ${str(e.t)}/Parent ${root} 0 R${i ? `/Prev ${it[i - 1]} 0 R` : ''}${i < it.length - 1 ? `/Next ${it[i + 1]} 0 R` : ''}/Dest[${pid[e.i]} 0 R/XYZ null ${N(L.H - e.y + 10)} null]>>`, it[i]));
    put(`<</Type/Outlines/First ${it[0]} 0 R/Last ${it.at(-1)} 0 R/Count ${it.length}>>`, root); out = `/Outlines ${root} 0 R`;
  }
  put(`<</Type/Catalog/Pages ${tree} 0 R/Lang(ar)/ViewerPreferences<</Direction/R2L/DisplayDocTitle true>>${out}>>`, cat);
  const inf = put(`<</Title ${str(info.title || '')}/Author ${str(info.poet || '')}/Producer(Diwani)>>`);
  const chunks = []; let pos = 0; const w = b => { b = typeof b === 'string' ? enc.encode(b) : b; chunks.push(b); pos += b.length; }, xr = [];
  w('%PDF-1.7\n'); w(new Uint8Array([37, 226, 227, 207, 211, 10]));
  objs.forEach((o, i) => { xr.push(pos); w(`${i + 1} 0 obj\n`); if (o.z) { w(o.d + '\nstream\n'); w(o.z); w('\nendstream'); } else w(o); w('\nendobj\n'); });
  const st = pos; w(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${xr.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objs.length + 1}/Root ${cat} 0 R/Info ${inf} 0 R>>\nstartxref\n${st}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}
/** يمر على حروف السطر بمواضعها النهائية مع توزيع الفراغ على المسافات */
export function glyphs(q, fn) {
  const { gl } = q.s, z = q.size; let shift = 0;
  if (!q.add) { for (const [g, x, y, k] of gl) fn(g, q.x + x * z, q.y - y * z, k); return; }
  for (const [g, x, y, k] of gl) {
    const sp = loaded[k].font.nominalGlyph(32);
    if (g === sp) { shift += q.add; continue; }
    fn(g, q.x + x * z + shift, q.y - y * z, k);
  }
}
