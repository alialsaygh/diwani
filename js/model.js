// نموذج البيانات: ديوان ← أبواب ← قصائد ← أسطر
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const FORMS = {
  amudi: { name: 'عمودي', hint: 'صدر وعجز' },
  abudhiya: { name: 'أبوذية', hint: 'أربعة أشطر لكل بيت' },
  darmi: { name: 'دارمي', hint: 'شطران لكل بيت' },
  latmiya: { name: 'لطمية', hint: 'مستهل وردّة ومقاطع' },
  muwashah: { name: 'موشح', hint: 'أقفال وأغصان' },
  hurr: { name: 'شعر حر', hint: 'أسطر مفردة' }
};
export const STATUS = { draft: 'مسودة', review: 'للمراجعة', done: 'جاهزة' };
export const METERS = ['الطويل', 'المديد', 'البسيط', 'الوافر', 'الكامل', 'الهزج', 'الرجز', 'الرمل', 'السريع', 'المنسرح', 'الخفيف', 'المضارع', 'المقتضب', 'المجتث', 'المتقارب', 'المتدارك', 'مجزوء الكامل', 'مجزوء الرمل', 'مجزوء الرجز', 'مخلّع البسيط', 'بحر النصاري', 'بحر الموشح', 'بحر المجاريد'];
export const OCC = ['مولد', 'وفاة / شهادة', 'محرم', 'عاشوراء', 'الأربعين', 'صفر', 'الغدير', 'المباهلة', 'رجب', 'شعبان', 'شهر رمضان', 'زيارة', 'مدح', 'رثاء'];
export const pair = (a = '', b = '') => ({ t: 'pair', a, b });
export const single = (a = '') => ({ t: 'single', a });
export const refrain = (a = '') => ({ t: 'refrain', a });
export const gap = () => ({ t: 'gap' });
export const starter = form => ({
  amudi: [pair()], abudhiya: [pair(), pair()], darmi: [pair()],
  latmiya: [refrain(), gap(), pair(), pair(), refrain()], muwashah: [single(), single(), gap(), pair(), pair(), single()], hurr: [single()]
})[form] || [pair()];
export const empty = r => r.t !== 'gap' && !(r.a || '').trim() && !(r.b || '').trim();
export const count = p => p.rows.filter(r => r.t === 'pair' && !empty(r)).length || p.rows.filter(r => r.t !== 'gap' && !empty(r)).length;

export const SIZES = { a5: ['A5', 419.53, 595.28], w17: ['17×24 سم', 481.89, 680.31], b5: ['B5', 498.9, 708.66], a4: ['A4', 595.28, 841.89], custom: ['مخصص', 0, 0] };
export const DEFAULTS = {
  tpl: 'husseini', size: 'w17', cw: 17, ch: 24, mt: 20, mb: 20, mi: 20, mo: 17, mirror: true,
  font: 'amiri', titleFont: 'ruqaa', fs: 16, ts: 23, lh: 1.75, vg: 4, sg: 14, hg: 26,
  arr: 'side', just: 'kashida', orn: 'star', titleOrn: true, frame: 'line', ink: '#1a1416', accent: '#8e1230', paper: '#ffffff',
  newPage: true, meta: true, num: 0, digits: 'ar', pageNum: 'bottom', header: true, toc: 'start', cover: 'arch', coverBg: '#2a0610', coverInk: '#f7ece6', notes: true
};
export const TEMPLATES = {
  husseini: { name: 'حسيني', set: { titleFont: 'ruqaa', font: 'amiri', accent: '#8e1230', cover: 'arch', coverBg: '#2a0610', coverInk: '#f7ece6', orn: 'star', frame: 'line', titleOrn: true, paper: '#ffffff', header: true } },
  classic: { name: 'كلاسيكي', set: { titleFont: 'amiri', font: 'scheh', accent: '#0f6470', cover: 'medal', coverBg: '#0c4650', coverInk: '#ffffff', orn: 'three', frame: 'double', titleOrn: true, paper: '#fffdf7', header: true } },
  simple: { name: 'بسيط', set: { titleFont: 'kufi', font: 'naskh', accent: '#1a1416', cover: 'plain', coverBg: '#ffffff', coverInk: '#1a1416', orn: 'none', frame: 'none', titleOrn: false, paper: '#ffffff', header: false } }
};
export const newDiwan = (title, poet) => ({ id: uid(), kind: 'diwan', title, poet, sub: '', ded: '', intro: '', babs: [], set: { ...DEFAULTS } });
export const newPoem = (d, bab, ord, form = 'amudi') => ({ id: uid(), kind: 'poem', d, bab: bab || '', ord, title: '', occ: '', person: '', meter: '', rhyme: '', date: '', form, status: 'draft', rows: starter(form) });

// ---- تقسيم نص ملصوق إلى أبيات ----
const SEP = /\s*(?:\*{2,}|\*\s*\*(?:\s*\*)*|\.{3,}|…+|={2,}|-{3,}|–{2,}|_{3,}|\t+|\s\/\s|\s\|\s|\|| {4,}|\u06DE|❖|✽|⁕)\s*/;
const clean = s => s.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g, '').replace(/\u00A0/g, ' ').replace(/ـ{2,}/g, 'ـ').replace(/\r/g, '');
export const tidy = s => clean(s || '').replace(/\s+/g, ' ').trim();
export function splitPair(line) {
  const p = clean(line).replace(/^\s*[\d\u0660-\u0669]+\s*[-.)ـ]\s*/, '').trim().split(SEP).map(tidy).filter(Boolean);
  return p.length === 2 ? pair(p[0], p[1]) : null;
}
export function guess(text) {
  const L = clean(text).split('\n').map(s => s.trim());
  const full = L.filter(s => s && !/^[*\s.…=❖✽-]+$/.test(s));
  if (full.length && full.filter(splitPair).length >= full.length * .5) return 'line';
  if (full.length < 2) return 'single';
  const len = full.map(s => tidy(s).replace(/[\u064B-\u0652]/g, '').length), avg = len.reduce((a, b) => a + b, 0) / len.length;
  const spread = Math.sqrt(len.reduce((a, b) => a + (b - avg) ** 2, 0) / len.length) / avg;
  return full.length % 2 === 0 && spread < .28 ? 'alt' : 'single';
}
export function parseText(text, mode) {
  const rows = []; let hold = null;
  const flush = () => { if (hold != null) { rows.push(single(hold)); hold = null; } };
  for (const raw of clean(text).split('\n')) {
    const s = raw.trim();
    if (!s || /^[*\s.…=❖✽-]+$/.test(s)) {
      if (mode === 'alt' && hold != null && !s) continue;
      flush(); if (rows.length && rows.at(-1).t !== 'gap') rows.push(gap()); continue;
    }
    if (mode === 'line') { rows.push(splitPair(raw) || single(tidy(s))); continue; }
    if (mode === 'alt') {
      const p = splitPair(raw);
      if (p) { flush(); rows.push(p); } else if (hold == null) hold = tidy(s); else { rows.push(pair(hold, tidy(s))); hold = null; }
      continue;
    }
    rows.push(single(tidy(s)));
  }
  flush();
  while (rows.at(-1)?.t === 'gap') rows.pop();
  // أسطر فارغة بين كل بيت وآخر ليست فواصل مقاطع
  const g = rows.filter(r => r.t === 'gap').length;
  return g && g >= rows.length - g - 1 && rows.length > 3 ? rows.filter(r => r.t !== 'gap') : rows;
}
export function poemText(p) {
  return [p.title, '', ...p.rows.map(r => r.t === 'gap' ? '' : r.t === 'pair' ? `${r.a} *** ${r.b}` : r.a)].join('\n').trim();
}

/** القصيدة كنص واحد قابل للتعديل: كل بيت في سطر، والردّة بين قوسين مربعين */
export const toText = rows => rows.filter(r => !empty(r)).map(r => r.t === 'gap' ? '' : r.t === 'pair' ? `${r.a || ''} *** ${r.b || ''}` : r.t === 'refrain' ? `[${r.a}]` : r.a).join('\n');
export function fromText(text, old = []) {
  const rows = [], pool = old.filter(r => r.n), key = r => tidy(r.a) + '|' + tidy(r.b);
  for (const raw of clean(text).split('\n')) {
    const s = raw.trim();
    if (!s || /^[❖✽]+$/.test(s)) { if (rows.length && rows.at(-1).t !== 'gap') rows.push(gap()); continue; }
    const m = /^\[(.+)\]$/.exec(s), half = /^(.*?)\s*\*{3}\s*(.*)$/.exec(s);
    rows.push(m ? refrain(tidy(m[1])) : half ? pair(tidy(half[1]), tidy(half[2])) : splitPair(raw) || single(tidy(s)));
  }
  while (rows.at(-1)?.t === 'gap') rows.pop();
  // الحواشي تبقى مع أبياتها: تطابق كامل أولاً ثم أحد الشطرين
  for (const o of pool) { const hit = rows.find(r => r.t !== 'gap' && !r.n && key(r) === key(o)) || rows.find(r => r.t !== 'gap' && !r.n && ((tidy(o.a) && tidy(r.a) === tidy(o.a)) || (tidy(o.b) && tidy(r.b) === tidy(o.b)))); if (hit) hit.n = o.n; }
  return rows;
}

export const SAMPLE = (() => {
  const d = { ...newDiwan('مدارس آيات', 'مختارات من شعر الولاء'), id: 'sample', sub: 'ديوان نموذجي للتجربة', ded: 'إلى كل شاعرٍ وقف قلمه على باب الحسين عليه السلام', babs: [{ id: 'sb1', title: 'المدائح' }, { id: 'sb2', title: 'المراثي' }], u: 1 };
  const P = (id, bab, ord, o, v) => ({ ...newPoem('sample', bab, ord), id, status: 'done', u: 1, ...o, rows: v.map(([a, b, n]) => n ? { ...pair(a, b), n } : pair(a, b)) });
  return [d,
    P('sample1', 'sb1', 1, { title: 'هذا الذي تعرف البطحاء وطأته', person: 'الإمام زين العابدين عليه السلام', meter: 'البسيط', rhyme: 'الميم', occ: 'مدح' }, [
      ['هذا الذي تعرفُ البطحاءُ وطأتَهُ', 'والبيتُ يعرفُهُ والحلُّ والحرمُ', 'من ميمية الفرزدق المشهورة. البطحاء: أرض مكة المنبسطة.'],
      ['هذا ابنُ خيرِ عبادِ اللهِ كلِّهمُ', 'هذا التقيُّ النقيُّ الطاهرُ العلمُ'],
      ['هذا ابنُ فاطمةٍ إن كنتَ جاهلَهُ', 'بجدِّهِ أنبياءُ اللهِ قد خُتموا'],
      ['وليسَ قولُكَ من هذا بضائرِهِ', 'العُربُ تعرفُ من أنكرتَ والعجمُ']]),
    P('sample2', 'sb1', 2, { title: 'طربتُ وما شوقاً إلى البيض', person: 'أهل البيت عليهم السلام', meter: 'الطويل', rhyme: 'الباء', occ: 'مدح' }, [
      ['طربتُ وما شوقاً إلى البيضِ أطربُ', 'ولا لعباً منّي وذو الشيبِ يلعبُ', 'من هاشميات الكميت بن زيد الأسدي.'],
      ['ولم يُلهني دارٌ ولا رسمُ منزلٍ', 'ولم يتطرّبني بنانٌ مخضّبُ'],
      ['وما ليَ إلا آلَ أحمدَ شيعةٌ', 'وما ليَ إلا مشعبَ الحقِّ مشعبُ']]),
    P('sample3', 'sb2', 1, { title: 'مدارس آيات', person: 'الإمام الحسين عليه السلام', meter: 'الطويل', rhyme: 'التاء', occ: 'رثاء' }, [
      ['مدارسُ آياتٍ خلتْ من تلاوةٍ', 'ومنزلُ وحيٍ مقفرُ العرصاتِ', 'من تائية دعبل الخزاعي. العرصات: ساحات الدار.'],
      ['لآلِ رسولِ اللهِ بالخيفِ من منىً', 'وبالركنِ والتعريفِ والجمراتِ'],
      ['ديارُ عليٍّ والحسينِ وجعفرٍ', 'وحمزةَ والسجادِ ذي الثفناتِ'],
      ['قفا نسألِ الدارَ التي خفَّ أهلُها', 'متى عهدُها بالصومِ والصلواتِ'],
      ['أفاطمُ لو خلتِ الحسينَ مجدّلاً', 'وقد ماتَ عطشاناً بشطِّ فراتِ'],
      ['إذن للطمتِ الخدَّ فاطمُ عندَهُ', 'وأجريتِ دمعَ العينِ في الوجناتِ']])];
})();
