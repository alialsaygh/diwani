import * as M from './model.js';
import * as store from './store.js';
import { FONTS, glyphPath, loaded } from './shape.js';
import { layout, ready } from './layout.js';
import { makePDF, glyphs } from './pdf.js';
import { makeDocx, readDocx } from './docx.js';
import { GUIDE } from './guide.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const cnt = (n, one, two, few, many) => n === 0 ? `لا ${few}` : n === 1 ? one : n === 2 ? two : n <= 10 ? `${ar(n)} ${few}` : `${ar(n)} ${many}`;
const nPoems = n => cnt(n, 'قصيدة واحدة', 'قصيدتان', 'قصائد', 'قصيدة'), nVerses = n => cnt(n, 'بيت واحد', 'بيتان', 'أبيات', 'بيتاً');
const I = { back: 'M9 5l7 7-7 7', undo: 'M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3', redo: 'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3', more: 'M5 12h.01M12 12h.01M19 12h.01', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6', plus: 'M12 5v14M5 12h14' };
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const app = $('#app'), dlg = $('#dlg');
let V = { v: 'shelf' }, sel = -1, undo = [], redo = [], lastEdit = 0, focusEl = null, openSet = new Set(['tpl']), L = null;
const D = () => store.items[V.d], P = () => store.items[V.p];
let tt; const toast = (m, ms = 3200, act, fn) => { const t = $('#toast'); t.textContent = m; if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { t.classList.remove('on'); fn(); }; t.append(b); } t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); };
const stat = () => V.v === 'poem' && store.state.sync !== 'error' && store.localSaved() ? (store.state.sync === 'saving' ? 'يحفظ…' : 'محفوظ') : ({ cloud: 'محفوظ في حسابك', saving: 'يحفظ…', error: 'محفوظ على الجهاز فقط', local: store.localSaved() ? 'محفوظ على الجهاز' : 'تعذر الحفظ! خذ نسخة احتياطية' })[store.state.sync];
const go = v => { if (V.v === 'poem' && P() && !P().del) store.snapshot(P()); V = v; sel = -1; undo = []; redo = []; render(); scrollTo(0, 0); };

// ---- رسم الصفحات ----
function paint(cv, p, px) {
  const k = px / p.w; cv.width = Math.round(p.w * k); cv.height = Math.round(p.h * k);
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  for (const q of p.ops) {
    if (q.k === 'p') { c.setTransform(k, 0, 0, k, 0, 0); c.beginPath(); for (const [t, ...a] of q.d) t === 'M' ? c.moveTo(...a) : t === 'L' ? c.lineTo(...a) : t === 'C' ? c.bezierCurveTo(...a) : c.closePath(); if (q.fill) { c.fillStyle = q.fill; c.fill(); } if (q.stroke) { c.strokeStyle = q.stroke; c.lineWidth = q.lw || 1; c.stroke(); } }
    else { c.fillStyle = q.color; glyphs(q, (g, x, y, f) => { const s = k * q.size / loaded[f].upem; c.setTransform(s, 0, 0, -s, x * k, y * k); c.fill(glyphPath(f, g)); }); }
  }
}
const lazy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target._p) { lazy.unobserve(e.target); paint(e.target, e.target._p, e.target._px); } }), { rootMargin: '600px' });
const put = (cv, p, px) => { cv.width = p.w; cv.height = p.h; cv.style.aspectRatio = `${p.w}/${p.h}`; cv._p = p; cv._px = px; lazy.observe(cv); };
async function coverOf(cv, d, set) { try { const x = { ...d, set: { ...d.set, ...set } }; if (x.set.cover === 'none') x.set.cover = 'plain'; await ready(x.set); const p = layout(x, []).pages[0]; paint(cv, p, 460); } catch (e) { console.warn(e); } }

// ---- الشاشات ----
const top = (title, back, btns = '') => `<header class="top"><div class="in">${back ? `<button data-a="${back}" aria-label="رجوع">${ic('back')}</button>` : ''}<h1>${h(title)}</h1><span class="st" id="st">${stat()}</span>${btns}</div></header>`;
function render() {
  if ((V.d && (!D() || D().del)) || (V.p && (!P() || P().del))) V = { v: 'shelf' };
  focusEl = null; ({ shelf, diwan, poem, guide })[V.v]();
}
function shelf() {
  const ds = store.diwans();
  const own = ds.some(d => d.u > 1), ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), inst = store.hosted && ios && !navigator.standalone && !store.get('noInstall');
  app.innerHTML = top('ديواني', '', '<button data-a="guide">الدليل</button>') + `<section class="shelf"><div class="books">${ds.map(d => `<button class="book" data-a="open" data-id="${h(d.id)}" aria-label="فتح ديوان ${h(d.title)}"><canvas width="17" height="24"></canvas></button>`).join('')}<button class="book" data-a="new"><span class="blank">ديوان جديد</span></button></div><div class="plank"></div></section>
  <main class="wrap"><div class="row"><button class="pri" data-a="new">ديوان جديد</button><button data-a="impnew">استيراد من Word</button></div>
  ${own ? '' : '<div class="hint"><h2 style="font-size:19px">ديوانك في ثلاث خطوات</h2><ol class="steps"><li><span>أنشئ ديواناً باسمه واسم الشاعر.</span></li><li><span>أضف القصائد: الصق القصيدة كاملة أو اكتبها بيتاً بيتاً.</span></li><li><span>اختر شكل الصفحات واحفظه PDF أو Word.</span></li></ol><div class="row"><button data-a="guide">اقرأ الدليل</button></div></div>'}
  ${store.needBackup() ? '<div class="hint"><p><b>احفظ نسخة احتياطية.</b> قصائدك على هذا الجهاز فقط، والنسخة تحميها لو ضاع الجهاز أو مُسحت بيانات المتصفح.</p><div class="row"><button class="pri" data-a="backup">حفظ نسخة احتياطية</button><button class="quiet" data-a="snooze">لاحقاً</button></div></div>' : ''}
  ${inst ? '<div class="hint"><p><b>ثبّت ديواني على جوالك:</b> من Safari اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». بعدها يفتح مثل أي تطبيق وبدون إنترنت. ثبّته قبل أن تبدأ الكتابة، لأن بيانات التطبيق المثبّت منفصلة عن المتصفح.</p><div class="row"><button class="quiet" data-a="noinst">إخفاء</button></div></div>' : ''}
  <div class="caps">${ds.map(d => { const p = store.poemsOf(d.id); return `<div class="item"><button class="t" data-a="open" data-id="${h(d.id)}"><b>${h(d.title)}</b><span class="dim sm">${d.id === 'sample' ? 'نموذج للتجربة، عدّل فيه أو احذفه' : h(d.poet || 'بدون اسم شاعر')} · ${nPoems(p.length)}</span></button><button class="quiet" data-a="dmenu" data-id="${h(d.id)}" aria-label="خيارات ${h(d.title)}">${ic('more')}</button></div>`; }).join('')}</div>
  <div class="row" style="margin-top:26px"><button data-a="backup">حفظ نسخة احتياطية</button><button data-a="restore">استرجاع نسخة</button></div></main>`;
  $$('.book canvas').forEach((c, i) => coverOf(c, ds[i]));
}
function guide() { app.innerHTML = top('دليل الاستخدام', 'shelf') + `<main class="wrap guide">${GUIDE}</main>`; $('#st').remove(); }
function diwan() {
  const d = D(), t = V.tab || 'poems';
  app.innerHTML = top(d.title, 'shelf', `<button data-a="info">بيانات</button>`) + `<nav class="tabs" role="tablist">${[['poems', 'القصائد'], ['pages', 'الصفحات'], ['export', 'التصدير']].map(([k, n]) => `<button role="tab" aria-selected="${t === k}" data-a="tab" data-id="${k}">${n}</button>`).join('')}</nav><main class="wrap" id="body"></main>`;
  ({ poems: tabPoems, pages: tabPages, export: tabExport })[t]();
}
const groups = d => { const ps = store.poemsOf(d.id), k = new Set(d.babs.map(b => b.id)); return [{ id: '', title: '' }, ...d.babs].map(b => ({ ...b, ps: ps.filter(p => (k.has(p.bab) ? p.bab : '') === b.id) })); };
function tabPoems() {
  const d = D(), g = groups(d), n = g.reduce((a, b) => a + b.ps.length, 0);
  $('#body').innerHTML = `<div class="row"><button class="pri" data-a="addpoem" data-id="">قصيدة جديدة</button><button data-a="addbab">باب جديد</button><span class="dim sm">${nPoems(n)}، ${nVerses(g.flatMap(b => b.ps).reduce((a, p) => a + M.count(p), 0))}</span></div>
  ${n > 6 ? '<label style="margin-top:14px"><span>بحث في العناوين والأبيات</span><input id="q" type="search"></label>' : ''}
  ${n ? '' : '<p class="dim" style="margin-top:24px">ابدأ بقصيدة جديدة، أو الصق قصيدة كاملة داخل المحرر وسيقسمها إلى أبيات.</p>'}
  ${g.map(b => `${b.id ? `<div class="bab"><h2>${h(b.title)}</h2><button class="quiet" data-a="addpoem" data-id="${h(b.id)}" aria-label="قصيدة جديدة في ${h(b.title)}">${ic('plus')}</button><button class="quiet" data-a="bmenu" data-id="${h(b.id)}" aria-label="خيارات باب ${h(b.title)}">${ic('more')}</button></div>` : ''}${b.ps.map(p => `<div class="item" data-q="${h(M.poemText(p).replace(/[\u064B-\u0652]/g, ''))}"><button class="t" data-a="poem" data-id="${h(p.id)}"><b>${h(p.title || 'بلا عنوان')}</b><span class="dim sm">${[M.FORMS[p.form]?.name, p.meter, nVerses(M.count(p)), p.occ].filter(Boolean).map(h).join(' · ')}</span></button><span class="tag ${h(p.status)}">${h(M.STATUS[p.status] || '')}</span><button class="quiet" data-a="pmenu" data-id="${h(p.id)}" aria-label="خيارات ${h(p.title)}">${ic('more')}</button></div>`).join('')}`).join('')}`;
}

// ---- محرر القصيدة ----
const rowHTML = (r, i, no) => `<div class="v ${r.t}" data-i="${i}"><span class="no">${no || ''}</span>${r.t === 'gap' ? `<button class="hems" data-a="selrow">فاصل</button>` : `<div class="hems ${r.t === 'pair' ? 'p' : ''}"><textarea rows="1" data-k="a" aria-label="${r.t === 'pair' ? 'الصدر' : r.t === 'refrain' ? 'الردّة' : 'السطر'}" placeholder="${r.t === 'pair' ? 'الصدر' : r.t === 'refrain' ? 'المستهل أو الردّة' : 'سطر'}">${h(r.a)}</textarea>${r.t === 'pair' ? `<textarea rows="1" data-k="b" aria-label="العجز" placeholder="العجز">${h(r.b)}</textarea>` : ''}</div>`}${r.n != null ? `<label class="note"><input data-k="n" value="${h(r.n)}" placeholder="حاشية تظهر أسفل الصفحة" aria-label="حاشية"></label>` : ''}</div>`;
const toolsHTML = r => `<div class="tools">${[['up', 'للأعلى'], ['down', 'للأسفل'], ...(r.t === 'gap' ? [] : [['note', r.n != null ? 'حذف الحاشية' : 'حاشية'], ['type', r.t === 'pair' ? 'اجعله سطراً مفرداً' : r.t === 'single' ? 'اجعله ردّة' : 'اجعله بيتاً'], ['dup', 'تكرار']]), ['ins', 'بيت بعده'], ['del', 'حذف']].map(([k, n]) => `<button data-a="r-${k}" class="${k === 'del' ? 'bad' : ''}">${n}</button>`).join('')}</div>`;
const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${h(k)}" ${k === v ? 'selected' : ''}>${h(n)}</option>`).join('');
function poem() {
  const p = P(), d = D();
  app.innerHTML = top(d.title, 'diwan', `<button data-a="undo" id="un" aria-label="تراجع">${ic('undo')}</button><button data-a="redo" id="re" aria-label="إعادة">${ic('redo')}</button><button data-a="see" style="font-weight:700">معاينة</button>`) +
    `<div class="keys"><div>${[['َ', 'فتحة'], ['ُ', 'ضمة'], ['ِ', 'كسرة'], ['ْ', 'سكون'], ['ّ', 'شدة'], ['ً', 'تنوين فتح'], ['ٌ', 'تنوين ضم'], ['ٍ', 'تنوين كسر'], ['ٰ', 'ألف خنجرية'], ['ـ', 'مدّ']].map(([c, n]) => `<button data-c="${c}" aria-label="${n}">${c === 'ـ' ? c : 'ـ' + c}</button>`).join('')}<button data-a="strip" style="font:14px/1 inherit;flex-basis:84px">حذف تشكيل</button></div></div>
  <main class="wrap ed"><input class="title" id="ptitle" value="${h(p.title)}" placeholder="عنوان القصيدة" aria-label="عنوان القصيدة">
  <details id="pinfo"><summary>${h([M.FORMS[p.form]?.name, M.STATUS[p.status], p.meter, p.occ].filter(Boolean).join(' · '))}</summary><div class="fields">
  <label><span>الشكل</span><select id="f-form" data-f="form">${opt(Object.fromEntries(Object.entries(M.FORMS).map(([k, f]) => [k, f.name])), p.form)}</select></label><label><span>الحالة</span><select id="f-status" data-f="status">${opt(M.STATUS, p.status)}</select></label>
  <label class="w"><span>الباب</span><select id="f-bab" data-f="bab">${opt({ '': 'بدون باب', ...Object.fromEntries(d.babs.map(b => [b.id, b.title])) }, p.bab)}</select></label>
  <label class="w"><span>في مَن قيلت</span><input id="f-person" data-f="person" value="${h(p.person)}" placeholder="مثل: الإمام الحسين عليه السلام"></label>
  <label><span>المناسبة</span><input id="f-occ" data-f="occ" list="occ" value="${h(p.occ)}"></label><label><span>البحر</span><input id="f-meter" data-f="meter" list="met" value="${h(p.meter)}"></label>
  <label><span>القافية</span><input id="f-rhyme" data-f="rhyme" value="${h(p.rhyme)}"></label><label><span>التاريخ</span><input id="f-date" data-f="date" value="${h(p.date)}" placeholder="محرم ١٤٤٨"></label></div>
  <datalist id="occ">${M.OCC.map(o => `<option>${o}`).join('')}</datalist><datalist id="met">${M.METERS.map(o => `<option>${o}`).join('')}</datalist></details>
  <div class="row" style="margin-top:14px"><button class="grow" data-a="paste">لصق قصيدة كاملة</button><button class="grow" data-a="astext">تعديل كنص واحد</button></div>
  <div id="rows" style="margin-top:12px"></div>
  <div class="adds"><button class="pri" data-a="add" data-id="pair">بيت</button><button data-a="add" data-id="single">سطر مفرد</button><button data-a="add" data-id="refrain">ردّة</button><button data-a="add" data-id="gap">فاصل</button></div></main>`;
  rows();
}
function rows(focus) {
  const p = P(); let n = 0; $('#rows').innerHTML = p.rows.map((r, i) => rowHTML(r, i, r.t === 'pair' ? ar(++n) : '')).join('');
  $$('#rows textarea').forEach(fit); if (sel >= p.rows.length) sel = -1; tools(); hist();
  if (focus) { const e = $(`.v[data-i="${focus[0]}"] [data-k="${focus[1]}"]`); if (e) { e.focus(); const c = focus[2] ?? e.value.length; e.setSelectionRange?.(c, c); } }
}
const fit = e => { if (CSS.supports('field-sizing', 'content')) return; e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; };
const tools = () => { $$('.tools').forEach(e => e.remove()); const e = $(`.v[data-i="${sel}"]`); if (e) e.insertAdjacentHTML('beforeend', toolsHTML(P().rows[sel])); };
const hist = () => { if ($('#un')) { $('#un').disabled = !undo.length; $('#re').disabled = !redo.length; } };
const mark = (force) => { const now = Date.now(); if (force || now - lastEdit > 900) { undo.push(JSON.stringify(P().rows)); if (undo.length > 100) undo.shift(); redo = []; } lastEdit = force ? 0 : now; };
const edit = (fn, focus) => { mark(true); const p = P(); fn(p.rows, p); store.save(p); rows(focus); };
const swapH = (from, to) => { if (!from.length) return; const p = P(); to.push(JSON.stringify(p.rows)); p.rows = JSON.parse(from.pop()); lastEdit = 0; store.save(p); rows(); };

// ---- الصفحات والإعدادات ----
const SET = [
  ['page', 'الصفحة', [['size', 'المقاس', 'sel', Object.fromEntries(Object.entries(M.SIZES).map(([k, v]) => [k, v[0]]))], ['cw', 'العرض (سم)', 'num', 8, 60, .1, s => s.size === 'custom'], ['ch', 'الارتفاع (سم)', 'num', 10, 80, .1, s => s.size === 'custom'], ['mt', 'هامش أعلى (مم)', 'num', 5, 60, 1], ['mb', 'هامش أسفل (مم)', 'num', 5, 60, 1], ['mi', 'هامش التجليد (مم)', 'num', 5, 60, 1], ['mo', 'الهامش الخارجي (مم)', 'num', 5, 60, 1], ['mirror', 'هوامش متقابلة للطباعة والتجليد', 'chk'], ['newPage', 'كل قصيدة في صفحة جديدة', 'chk']]],
  ['font', 'الخط', [['font', 'خط الأبيات', 'sel', Object.fromEntries(['amiri', 'scheh', 'naskh'].map(k => [k, FONTS[k].name]))], ['titleFont', 'خط العناوين', 'sel', Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f.name]))], ['fs', 'حجم الأبيات', 'rng', 10, 28, .5], ['ts', 'حجم العناوين', 'rng', 14, 44, 1], ['ink', 'لون النص', 'col'], ['accent', 'لون العناوين والزخارف', 'col']]],
  ['verse', 'الأبيات', [['arr', 'ترتيب الشطرين', 'seg', { side: 'متقابل', stair: 'متدرج', stack: 'تحت بعض' }], ['just', 'محاذاة الأطراف', 'seg', { kashida: 'كشيدة', space: 'مسافات', none: 'بدون' }], ['lh', 'ارتفاع السطر', 'rng', 1.3, 2.6, .05], ['vg', 'المسافة بين الأبيات', 'rng', 0, 24, 1], ['hg', 'المسافة بين الشطرين', 'rng', 8, 70, 1], ['sg', 'المسافة بين المقاطع', 'rng', 4, 40, 1], ['num', 'ترقيم الأبيات', 'seg', { 0: 'بدون', 1: 'كل بيت', 5: 'كل ٥' }]]],
  ['orn', 'الزخرفة', [['frame', 'إطار الصفحة', 'sel', { none: 'بدون', line: 'خط واحد', double: 'خط مزدوج', corner: 'نجوم الزوايا' }], ['orn', 'فاصل المقاطع', 'sel', { none: 'بدون', star: 'نجمة ثمانية', three: 'ثلاث نجوم', rule: 'خط' }], ['paper', 'لون الورق', 'col'], ['titleOrn', 'زخرفة تحت العنوان', 'chk']]],
  ['cover', 'الغلاف', [['cover', 'شكل الغلاف', 'sel', { arch: 'محراب', medal: 'شمسة', plain: 'بسيط', none: 'بدون غلاف' }], ['coverBg', 'لون الخلفية', 'col'], ['coverInk', 'لون الكتابة', 'col']]],
  ['book', 'الفهرس والترقيم', [['toc', 'الفهرس', 'seg', { start: 'في البداية', end: 'في النهاية', none: 'بدون' }], ['pageNum', 'رقم الصفحة', 'seg', { bottom: 'الوسط', outer: 'الطرف', none: 'بدون' }], ['digits', 'الأرقام', 'seg', { ar: '١٢٣', en: '123' }], ['header', 'اسم الباب أعلى الصفحة', 'chk'], ['meta', 'بيانات القصيدة تحت العنوان', 'chk'], ['notes', 'إظهار الحواشي', 'chk']]]
];
const sval = () => ({ ...M.DEFAULTS, ...D().set });
const ctl = ([k, n, t, a, b, c, show], s) => {
  if (t === 'num' && show && !show(s)) return ''; const id = `s-${k}`, v = s[k];
  if (t === 'chk') return `<label class="chk w"><input type="checkbox" id="${id}" data-s="${k}" ${v ? 'checked' : ''}>${n}</label>`;
  if (t === 'seg') return `<div class="w" role="group" aria-label="${n}"><div class="dim sm">${n}</div><div class="seg">${Object.entries(a).map(([q, m]) => `<button data-a="seg" data-s="${k}" data-v="${q}" aria-pressed="${String(v) === q}">${m}</button>`).join('')}</div></div>`;
  if (t === 'rng') return `<label class="w"><span>${n}<b id="o-${k}">${ar(v)}</b></span><input type="range" id="${id}" data-s="${k}" min="${a}" max="${b}" step="${c}" value="${v}"></label>`;
  return `<label><span>${n}</span>${t === 'sel' ? `<select id="${id}" data-s="${k}">${opt(a, v)}</select>` : `<input id="${id}" data-s="${k}" type="${t === 'col' ? 'color' : 'number'}" ${t === 'num' ? `inputmode="decimal" min="${a}" max="${b}" step="${c}"` : ''} value="${h(v)}">`}</label>`;
};
function tabPages() {
  $('#body').innerHTML = `<div class="studio"><div class="view"><div class="pages" id="pages"><p class="dim" style="padding:40px">يجهز الصفحات…</p></div><p class="dim sm" id="pinfo" style="text-align:center"></p></div><div class="set" id="set"></div></div>`;
  settings(); preview();
}
function settings() {
  const s = sval();
  $('#set').innerHTML = `<details data-g="tpl" ${openSet.has('tpl') ? 'open' : ''}><summary>القالب</summary><div class="tpls" style="padding-bottom:16px">${Object.entries(M.TEMPLATES).map(([k, t]) => `<button data-a="tpl" data-id="${k}" aria-pressed="${s.tpl === k}"><canvas width="17" height="24"></canvas>${t.name}</button>`).join('')}</div></details>` +
    SET.map(([g, n, f]) => `<details data-g="${g}" ${openSet.has(g) ? 'open' : ''}><summary>${n}</summary><div class="fields">${f.map(c => ctl(c, s)).join('')}</div></details>`).join('') + '<button data-a="reset" class="quiet" style="margin-top:10px">إرجاع الإعدادات الأصلية</button>';
  $$('#set details').forEach(e => e.addEventListener('toggle', () => openSet[e.open ? 'add' : 'delete'](e.dataset.g)));
  $$('.tpls canvas').forEach((c, i) => coverOf(c, D(), { size: 'w17', ...Object.values(M.TEMPLATES)[i].set }));
}
let pt, pn = 0;
const preview = (ms = 0) => { clearTimeout(pt); pt = setTimeout(async () => {
  const box = $('#pages'), my = ++pn; if (!box) return;
  try { await ready(D().set); if (my !== pn || !$('#pages')) return; L = layout(D(), store.poemsOf(V.d)); } catch (e) { console.error(e); box.innerHTML = '<p style="padding:30px">تعذر تجهيز الصفحات. تحقق من الاتصال ثم أعد فتح التبويب.</p>'; return; }
  while (box.children.length > L.pages.length || box.firstElementChild?.tagName === 'P') box.lastElementChild.remove();
  while (box.children.length < L.pages.length) box.insertAdjacentHTML('beforeend', '<button class="pg" data-a="zoom"><canvas></canvas><span></span></button>');
  const px = Math.min(1100, 440 * Math.min(2.5, devicePixelRatio || 1));
  L.pages.forEach((p, i) => { const b = box.children[i], n = p.kind === 'cover' ? 'الغلاف' : ar(p.n); b.dataset.id = i; b.setAttribute('aria-label', 'تكبير الصفحة ' + n); b.lastElementChild.textContent = n; put(b.firstElementChild, p, px); });
  $('#pinfo').textContent = cnt(L.pages.length, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة') + ' بالغلاف. اضغط الصفحة لتكبيرها';
}, ms); };
const setv = (k, v) => { const d = D(); d.set = { ...sval(), [k]: v }; store.save(d); preview(120); };

// ---- التصدير ----
function tabExport() {
  const g = groups(D());
  $('#body').innerHTML = `<section class="ex"><h2>PDF للطباعة والنشر</h2><p class="dim">بنفس شكل المعاينة، والخطوط محفوظة داخل الملف.</p><label><span>ماذا تصدّر؟</span><select id="scope"><option value="">الديوان كاملاً</option>${g.filter(b => b.id && b.ps.length).map(b => `<option value="b:${h(b.id)}">باب ${h(b.title)}</option>`).join('')}${g.flatMap(b => b.ps).map(p => `<option value="p:${h(p.id)}">${h(p.title || 'بلا عنوان')}</option>`).join('')}</select></label><button class="pri" data-a="pdf">حفظ PDF</button></section>
  <section class="ex"><h2>التعديل في Word</h2><p class="dim">احفظ الديوان ملف Word وعدّل الأبيات والعناوين هناك، ثم استورده هنا لتحديث الديوان. قبل التحديث ترى ما الذي تغيّر.</p><div class="row"><button class="pri grow" data-a="docx">حفظ ملف Word</button><button class="grow" data-a="impupd">استيراد بعد التعديل</button></div></section>`;
}
async function run(btn, msg, fn) { if (btn) { btn.disabled = true; btn._t = btn.textContent; btn.textContent = msg; } try { await fn(); } catch (e) { console.warn(e); toast(e.message || 'حدث خطأ غير متوقع', 5000); } finally { if (btn) { btn.disabled = false; btn.textContent = btn._t; } } }
const scoped = (d, sc) => { const ps = store.poemsOf(d.id); return !sc ? null : sc[0] === 'p' ? [sc.slice(2)] : ps.filter(p => p.bab === sc.slice(2)).map(p => p.id); };

// ---- النوافذ ----
let dcb = null;
const show = (title, body, act, cb, cls = '') => { dcb = cb; dlg.className = cls; dlg.innerHTML = `<form method="dialog"><h2 id="dlgt">${h(title)}</h2>${body}<div class="act">${act}</div></form>`; if (!dlg.open) dlg.showModal(); };
const CX = '<button value="" formnovalidate>إلغاء</button>';
const ask = (t, body, yes, cb) => show(t, `<p>${h(body)}</p>`, `<button value="ok" class="pri">${yes}</button>${CX}`, v => v === 'ok' && cb());
const menu = (t, list) => show(t, `<div class="menu">${list.filter(Boolean).map(([n, , bad], i) => `<button value="${i}" class="${bad ? 'bad' : ''}">${n}</button>`).join('')}</div>`, '<button value="">إغلاق</button>', v => v !== '' && list.filter(Boolean)[+v][1]());
dlg.addEventListener('submit', e => { e.preventDefault(); const v = e.submitter?.value ?? '', cb = dcb, data = Object.fromEntries(new FormData(e.target)); dcb = null; dlg.close(); cb?.(v, data); });
dlg.addEventListener('click', e => { const r = dlg.getBoundingClientRect(); if (e.target === dlg && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) dlg.close(); });
const fld = (n, l, v = '', o = '') => `<label><span>${l}</span><input name="${n}" id="d-${n}" value="${h(v)}" ${o}></label>`;
function zoomPages(pages, at = 0) {
  show('معاينة', pages.map(() => '<canvas></canvas>').join(''), '<button value="">إغلاق</button>', null, 'big');
  const px = Math.min(1600, Math.min(880, innerWidth) * Math.min(3, devicePixelRatio || 1)); $$('canvas', dlg).forEach((c, i) => put(c, pages[i], px)); requestAnimationFrame(() => { if (at) $$('canvas', dlg)[at]?.scrollIntoView(); });
}
function pasteDlg(text = '', bab = null) {
  const isNew = bab != null;
  show('لصق قصيدة كاملة', `<div class="f">${isNew ? fld('title', 'عنوان القصيدة (اختياري)') : ''}<textarea autofocus id="d-paste" name="t" rows="6" style="min-height:150px;overflow:auto" placeholder="الصق الأبيات هنا" aria-label="نص القصيدة">${h(text)}</textarea><label><span>كيف كُتبت؟</span><select id="d-mode" name="m"><option value="alt">كل سطر شطر (صدر ثم عجز)</option><option value="line">كل سطر بيت كامل (بينهما *** أو مسافة)</option><option value="single">أسطر مفردة</option></select></label>${isNew ? `<label><span>شكل القصيدة</span><select id="d-form" name="form">${opt(Object.fromEntries(Object.entries(M.FORMS).map(([k, f]) => [k, f.name])), 'amudi')}</select></label>` : ''}<div class="prev" id="d-prev" aria-live="polite"></div></div>`, `<button value="add" class="pri">${isNew ? 'إنشاء القصيدة' : 'إضافة إلى القصيدة'}</button>${isNew ? '' : '<button value="rep">استبدال الكل</button>'}${CX}`, (v, f) => {
    const r = M.parseText(f.t || '', f.m); if (!v) return; if (!r.length) return toast('لم تلصق أي أبيات');
    if (isNew) { const p = { ...M.newPoem(V.d, bab, (store.poemsOf(V.d).at(-1)?.ord || 0) + 1, f.form), title: f.title.trim(), rows: r }; store.save(p); go({ v: 'poem', d: V.d, p: p.id }); return toast('أُضيف ' + nVerses(M.count(p))); }
    edit((rs, p) => { p.rows = v === 'rep' || rs.every(x => M.empty(x) || x.t === 'gap') ? r : [...rs.filter((x, i) => i < rs.length - 1 || !M.empty(x)), ...r]; }); toast('أُضيف ' + nVerses(r.filter(x => x.t === 'pair').length || r.length));
  });
  const T = $('#d-paste'), m = $('#d-mode'), up = () => { const r = M.parseText(T.value, m.value); $('#d-prev').innerHTML = r.length ? r.slice(0, 40).map(x => x.t === 'gap' ? '<div>❖</div>' : x.t === 'pair' ? `<div class="p"><span>${h(x.a)}</span><span>${h(x.b)}</span></div>` : `<div>${h(x.a)}</div>`).join('') : '<div>تظهر الأبيات هنا بعد التقسيم</div>'; };
  T.addEventListener('input', () => { if (!m.dataset.u) m.value = M.guess(T.value); up(); }); m.addEventListener('change', () => { m.dataset.u = 1; up(); }); if (text) m.value = M.guess(text); up();
}
function textDlg() {
  const p = P();
  show('تعديل القصيدة كنص واحد', `<div class="f"><p class="dim sm">كل بيت في سطر، وبين الشطرين <code>***</code>. السطر الفارغ فاصل، والردّة بين قوسين <code>[ ]</code>.</p><textarea id="d-text" name="t" aria-label="نص القصيدة" style="min-height:44dvh;overflow:auto;font:20px/1.9 Amiri,serif">${h(M.toText(p.rows))}</textarea></div>`, `<button value="ok" class="pri">حفظ التعديل</button>${CX}`, (v, f) => { if (!v) return; const r = M.fromText(f.t || '', p.rows); edit((_, q) => { q.rows = r.length ? r : M.starter(q.form); }); toast('حُفظ التعديل'); });
}
function gone(list, msg) { const keep = list.map(x => structuredClone(x)); list.forEach(store.remove); render(); toast(msg, 9000, 'تراجع', () => { keep.forEach(x => { const u = store.items[x.id]?.u || 0; store.save({ ...x, u }); }); render(); }); }
function infoDlg() {
  const d = D(); show('بيانات الديوان', `<div class="f">${fld('title', 'اسم الديوان', d.title, 'required')}${fld('poet', 'اسم الشاعر', d.poet)}${fld('sub', 'عنوان فرعي', d.sub)}<label><span>الإهداء</span><textarea name="ded" id="d-ded" rows="3">${h(d.ded)}</textarea></label><label><span>المقدمة</span><textarea name="intro" id="d-intro" rows="7" style="overflow:auto">${h(d.intro)}</textarea></label></div>`, `<button value="ok" class="pri">حفظ</button>${CX}`, (v, f) => { if (v) { Object.assign(d, f); d.title = d.title.trim() || 'ديوان'; store.save(d); render(); } });
}
const newD = () => show('ديوان جديد', `<div class="f">${fld('title', 'اسم الديوان', '', 'required')}${fld('poet', 'اسم الشاعر')}</div>`, `<button value="ok" class="pri">إنشاء</button>${CX}`, (v, f) => { if (!v) return; const d = M.newDiwan(f.title.trim() || 'ديوان', f.poet.trim()); store.save(d); go({ v: 'diwan', d: d.id }); });
const newP = bab => show('قصيدة جديدة', `<div class="menu"><button value="paste" class="pri">لصق قصيدة كاملة</button><p class="dim sm" style="margin-top:8px">أو اكتبها بيتاً بيتاً، واختر الشكل:</p>${Object.entries(M.FORMS).map(([k, f]) => `<button value="${k}"><b>${f.name}</b> <span class="dim sm">${f.hint}</span></button>`).join('')}</div>`, CX, v => { if (!v) return; if (v === 'paste') return pasteDlg('', bab); const ps = store.poemsOf(V.d), p = M.newPoem(V.d, bab, (ps.at(-1)?.ord || 0) + 1, v); store.save(p); go({ v: 'poem', d: V.d, p: p.id }); $('#ptitle').focus(); });
const babDlg = b => show(b ? 'اسم الباب' : 'باب جديد', fld('t', 'اسم الباب', b?.title, 'required placeholder="مثل: المراثي"'), `<button value="ok" class="pri">حفظ</button>${CX}`, (v, f) => { if (!v || !f.t.trim()) return; const d = D(); if (b) d.babs.find(x => x.id === b.id).title = f.t.trim(); else d.babs.push({ id: M.uid(), title: f.t.trim() }); store.save(d); render(); });
const move = (list, i, s) => { const j = i + s; if (j < 0 || j >= list.length) return false; [list[i], list[j]] = [list[j], list[i]]; return true; };
function movePoem(p, s) { const g = groups(D()).find(b => b.ps.includes(p)).ps, all = store.poemsOf(V.d), i = g.indexOf(p); if (!g[i + s]) return; const q = g[i + s], a = p.ord, b = q.ord; if (a === b) all.forEach((x, k) => { x.ord = k + 1; store.save(x); }); [p.ord, q.ord] = [q.ord, p.ord]; store.save(p); store.save(q); render(); }

// ---- استيراد Word ----
let impMode = 'new';
async function gotDocx(file) {
  toast('يقرأ ملف Word…'); let R;
  if (/\.doc$/i.test(file.name)) throw new Error('هذه صيغة Word القديمة. احفظ الملف بصيغة ‎.docx ثم أعد المحاولة.');
  R = await readDocx(await file.arrayBuffer()); if (!R.poems.length) throw new Error('لم أجد أبياتاً في هذا الملف');
  const name = R.title || file.name.replace(/\.docx$/i, ''), total = nVerses(R.poems.reduce((a, p) => a + M.count(p), 0));
  if (impMode === 'new') return show('استيراد ديوان', `<div class="f"><p>وجدت ${nPoems(R.poems.length)}، ${total}${R.babs.length ? '، موزعة على ' + cnt(R.babs.length, 'باب واحد', 'بابين', 'أبواب', 'باباً') : ''}.</p><div class="prev">${R.poems.map(p => `<div>${h(p.title)}</div>`).join('')}</div>${fld('title', 'اسم الديوان', name, 'required')}${fld('poet', 'اسم الشاعر', R.poet)}</div>`, `<button value="ok" class="pri">إنشاء الديوان</button>${CX}`, (v, f) => {
    if (!v) return; const d = M.newDiwan(f.title.trim() || name, f.poet.trim()), ids = {}; Object.assign(d, { sub: R.sub, ded: R.ded, intro: R.intro, babs: R.babs.map(b => ({ id: ids[b.id] = M.uid(), title: b.title })) }); store.save(d);
    R.poems.forEach((p, i) => { const n = M.newPoem(d.id, ids[p.bab] || '', i + 1, p.form); store.save({ ...n, ...pick(p), rows: p.rows }); }); go({ v: 'diwan', d: d.id }); toast('تم إنشاء الديوان. راجع تقسيم الأبيات');
  });
  const d = D(), mine = store.poemsOf(d.id), ours = R.id === d.id, by = new Map(mine.map(p => [p.id, p])), hit = new Set(), ch = [], add = [];
  const bn = (l, id) => l.find(b => b.id === id)?.title || '';
  for (const p of R.poems) { const o = (ours && by.get(p.id)) || mine.find(q => !hit.has(q.id) && M.tidy(q.title) === p.title); if (o && !hit.has(o.id)) { hit.add(o.id); p.o = o; const norm = r => JSON.stringify(r.filter(x => !M.empty(x)).filter((x, i, l) => x.t !== 'gap' || (i && l[i - 1].t !== 'gap' && l.slice(i).some(y => y.t !== 'gap'))).map(x => [x.t, M.tidy(x.a), M.tidy(x.b), M.tidy(x.n)])); if (norm(o.rows) !== norm(p.rows) || M.tidy(o.title || 'بلا عنوان') !== p.title || (p.meta && Object.entries(pick(p)).some(([k, v]) => k !== 'title' && M.tidy(o[k]) !== v)) || (R.babs.length && bn(d.babs, o.bab) !== bn(R.babs, p.bab))) ch.push(p); } else { p.o = null; add.push(p); } }
  const gone = mine.filter(p => !hit.has(p.id)), li = (t, l) => l.length ? `<h3 style="font-size:16px">${t}</h3><div class="prev" style="max-height:130px">${l.map(p => `<div>${h(p.title || 'بلا عنوان')}</div>`).join('')}</div>` : '';
  show('تحديث الديوان من Word', `<div class="f">${ours ? '' : '<p class="bad">هذا الملف لم يُصدَّر من هذا الديوان، لذلك طابقتُ القصائد بعناوينها.</p>'}${ch.length + add.length + gone.length ? '' : '<p>القصائد مطابقة لما في التطبيق.</p>'}${li('قصائد تغيّرت', ch)}${li('قصائد جديدة', add)}${li('غير موجودة في الملف', gone)}${gone.length ? '<label class="chk"><input type="checkbox" name="rm" id="d-rm">احذفها من الديوان أيضاً</label>' : ''}<p class="dim sm">النسخة السابقة من كل قصيدة تبقى في «النسخ السابقة» على هذا الجهاز.</p></div>`, `<button value="ok" class="pri">تحديث الديوان</button>${CX}`, (v, f) => {
    if (!v) return; const ids = { '': '' };
    if (ours) { for (const k of ['title', 'poet', 'sub', 'ded', 'intro']) d[k] = R[k] || (k === 'title' ? d.title : ''); }
    if (R.babs.length) { const old = d.babs; const nb = R.babs.map(b => { const o = old.find(x => ours && x.id === b.id) || old.find(x => x.title === b.title); const id = o?.id || M.uid(); ids[b.id] = id; return { id, title: b.title }; }); d.babs = [...nb, ...old.filter(o => !nb.some(b => b.id === o.id) && (!f.rm && gone.some(p => p.bab === o.id)))]; }
    store.save(d);
    R.poems.forEach((p, i) => { const { o, meta } = p, b = R.babs.length ? ids[p.bab] || '' : o?.bab || ''; if (o) { store.snapshot(o); const n = { ...o, ...(meta ? pick(p) : { title: p.title }), bab: b, ord: i + 1, rows: p.rows, form: meta ? p.form : o.form }; store.save(n); store.snapshot(n); } else store.save({ ...M.newPoem(d.id, b, i + 1, p.form), ...pick(p), rows: p.rows }); });
    gone.forEach((p, i) => { if (f.rm) store.remove(p); else { p.ord = R.poems.length + i + 1; store.save(p); } }); V.tab = 'poems'; render(); toast('تم تحديث الديوان');
  });
}
const pick = p => Object.fromEntries(['title', 'person', 'occ', 'meter', 'rhyme', 'date'].map(k => [k, p[k] || '']));
$('#fdocx').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) run(null, '', () => gotDocx(f)); });
$('#fjson').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) run(null, '', async () => { let r; try { r = store.restore(await f.text()); } catch (x) { throw new Error(x instanceof SyntaxError ? 'الملف ليس نسخة احتياطية صالحة' : x.message); } render(); toast(r.n ? 'تم استرجاع النسخة' : 'ما لديك أحدث من النسخة، فلم يتغير شيء'); }); });

// ---- الأوامر ----
const today = () => { const t = new Date(); return [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const A = {
  shelf: () => go({ v: 'shelf' }), diwan: () => go({ v: 'diwan', d: V.d }), open: id => go({ v: 'diwan', d: id }), new: newD, info: infoDlg, poem: id => go({ v: 'poem', d: V.d, p: id }), addpoem: newP, addbab: () => babDlg(),
  tab: id => { V.tab = id; render(); }, impnew: () => { impMode = 'new'; $('#fdocx').click(); }, impupd: () => { impMode = 'upd'; $('#fdocx').click(); }, restore: () => $('#fjson').click(),
  backup: (_, b) => run(b, 'يجهز…', async () => { if (await store.saveFile(`ديواني نسخة احتياطية ${today()}.json`, new Blob([store.backup()], { type: 'application/json' }))) { store.setPref('backup', Date.now()); render(); toast('حُفظت النسخة الاحتياطية'); } }),
  dmenu: id => { const d = store.items[id]; menu(d.title, [['فتح', () => A.open(id)], ['نسخ الديوان', () => { const n = { ...structuredClone(d), id: M.uid(), title: d.title + ' (نسخة)' }; store.save(n); store.poemsOf(id).forEach(p => store.save({ ...structuredClone(p), id: M.uid(), d: n.id })); render(); }], ['حذف الديوان', () => ask('حذف الديوان؟', `سيُحذف «${d.title}» مع كل قصائده.`, 'حذف', () => gone([d, ...store.poemsOf(id)], 'حُذف الديوان')), 1]]); },
  bmenu: id => { const d = D(), i = d.babs.findIndex(b => b.id === id), b = d.babs[i]; menu(b.title, [['تغيير الاسم', () => babDlg(b)], i && ['تقديم الباب', () => { move(d.babs, i, -1); store.save(d); render(); }], i < d.babs.length - 1 && ['تأخير الباب', () => { move(d.babs, i, 1); store.save(d); render(); }], ['حذف الباب مع إبقاء قصائده', () => { d.babs.splice(i, 1); store.save(d); store.poemsOf(d.id).filter(p => p.bab === id).forEach(p => { p.bab = ''; store.save(p); }); render(); }, 1]]); },
  pmenu: id => { const p = store.items[id]; menu(p.title || 'بلا عنوان', [['تقديم في الترتيب', () => movePoem(p, -1)], ['تأخير في الترتيب', () => movePoem(p, 1)], D().babs.length && ['نقل إلى باب آخر', () => menu('اختر الباب', [{ id: '', title: 'بدون باب' }, ...D().babs].map(b => [h(b.title), () => { p.bab = b.id; store.save(p); render(); }]))], ['نسخ النص', () => navigator.clipboard.writeText(M.poemText(p)).then(() => toast('نُسخ النص'), () => toast('تعذر النسخ في هذا المتصفح'))], ['تكرار القصيدة', () => { store.save({ ...structuredClone(p), id: M.uid(), title: p.title + ' (نسخة)', ord: p.ord + .5 }); render(); }], store.history(id).length && ['النسخ السابقة', () => A.versions(id)], ['حذف القصيدة', () => gone([p], 'حُذفت القصيدة'), 1]]); },
  versions: id => { const p = store.items[id]; menu('النسخ السابقة', store.history(id).map(v => [`${h(new Date(v.t).toLocaleString('ar', { dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'arab' }))} · ${nVerses(M.count({ rows: JSON.parse(v.j) }))}`, () => { const r = JSON.parse(v.j); show('استرجاع هذه النسخة؟', `<div class="prev">${r.map(x => x.t === 'gap' ? '<div>❖</div>' : `<div class="p"><span>${h(x.a)}</span>${x.t === 'pair' ? `<span>${h(x.b)}</span>` : ''}</div>`).join('')}</div>`, `<button value="ok" class="pri">استرجاع</button>${CX}`, q => { if (q) { store.snapshot(p); p.rows = r; store.save(p); render(); toast('تم الاسترجاع'); } }); }])); },
  undo: () => swapH(undo, redo), redo: () => swapH(redo, undo),
  see: (_, b) => run(null, '', async () => { await ready(D().set); zoomPages(layout(D(), store.poemsOf(V.d), { only: [V.p] }).pages); }),
  zoom: id => zoomPages(L.pages, +id),
  selrow: (_, b) => { sel = +b.closest('.v').dataset.i; tools(); },
  add: t => { const at = P().rows.length; sel = at; edit(r => r.push(M[t]()), [at, 'a']); }, paste: () => pasteDlg(), astext: textDlg,
  guide: () => go({ v: 'guide' }), sec: id => $('#' + id)?.scrollIntoView({ behavior: 'smooth' }), snooze: () => { store.setPref('snooze', Date.now()); render(); }, noinst: () => { store.setPref('noInstall', 1); render(); },
  reset: () => ask('إرجاع الإعدادات الأصلية؟', 'ترجع كل إعدادات صفحات هذا الديوان كما كانت أول مرة. القصائد لا تتأثر.', 'إرجاع', () => { const d = D(); d.set = { ...M.DEFAULTS }; store.save(d); settings(); preview(); }),
  'r-up': () => { if (sel > 0) { const i = sel--; edit(r => move(r, i, -1)); } }, 'r-down': () => { if (sel < P().rows.length - 1) { const i = sel++; edit(r => move(r, i, 1)); } },
  'r-del': () => { const i = sel; sel = -1; edit(r => r.splice(i, 1)); }, 'r-dup': () => { const i = sel++; edit(r => r.splice(i + 1, 0, { ...r[i] })); }, 'r-ins': () => { const i = ++sel; edit(r => r.splice(i, 0, M.pair()), [i, 'a']); },
  'r-note': () => { const i = sel, on = P().rows[i].n == null; edit(r => { if (on) r[i].n = ''; else delete r[i].n; }, on ? [i, 'n'] : null); },
  'r-type': () => edit(r => { const o = r[sel], n = o.n != null ? { n: o.n } : {}; r[sel] = { ...(o.t === 'pair' ? M.single([o.a, o.b].filter(Boolean).join(' ')) : o.t === 'single' ? M.refrain(o.a) : M.pair(o.a)), ...n }; }),
  strip: () => { const e = focusEl; if (!e?.isConnected) return toast('ضع المؤشر داخل الشطر أولاً'); mark(true); e.value = e.value.replace(/[\u064B-\u0652\u0670]/g, ''); e.dispatchEvent(new Event('input', { bubbles: true })); e.focus(); },
  tpl: k => { const d = D(); d.set = { ...sval(), ...M.TEMPLATES[k].set, tpl: k }; store.save(d); settings(); preview(); },
  seg: (_, b) => { const k = b.dataset.s, v = b.dataset.v; setv(k, k === 'num' ? +v : v); $$(`[data-a=seg][data-s=${k}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); },
  pdf: (_, b) => run(b, 'يجهز الملف…', async () => { const d = D(), sc = $('#scope').value, only = scoped(d, sc); await ready(d.set); const l = layout(d, store.poemsOf(d.id), only ? { only } : {}), n = sc[0] === 'p' ? store.items[sc.slice(2)].title : sc[0] === 'b' ? d.babs.find(q => q.id === sc.slice(2)).title : d.title; if (await store.saveFile((n || 'قصيدة') + '.pdf', await makePDF(l, { title: n, poet: d.poet }))) toast('تم حفظ PDF'); }),
  docx: (_, b) => run(b, 'يجهز الملف…', async () => { const d = D(); await ready(d.set); if (await store.saveFile(d.title + '.docx', await makeDocx(d, store.poemsOf(d.id)))) toast('تم حفظ ملف Word'); })
};
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b.dataset.id, b); });
app.addEventListener('pointerdown', e => { if (e.target.closest('.keys button')) e.preventDefault(); });
app.addEventListener('mousedown', e => { if (e.target.closest('.keys button')) e.preventDefault(); });
app.addEventListener('click', e => { const c = e.target.closest('[data-c]')?.dataset.c, f = focusEl; if (!c) return; if (!f?.isConnected) return toast('ضع المؤشر داخل الشطر أولاً'); const a = f.selectionStart; f.setRangeText(c, a, f.selectionEnd, 'end'); f.dispatchEvent(new Event('input', { bubbles: true })); f.focus(); });
app.addEventListener('focusin', e => { const v = e.target.closest?.('.v'); if (!v || !e.target.dataset.k) return; focusEl = e.target; if (sel !== +v.dataset.i) { sel = +v.dataset.i; tools(); } });
app.addEventListener('input', e => {
  const t = e.target, p = V.p && P();
  if (t.id === 'q') { const q = t.value.replace(/[\u064B-\u0652]/g, '').trim(); $$('.item[data-q]').forEach(i => { i.hidden = false; i.style.display = i.dataset.q.includes(q) ? '' : 'none'; }); return; }
  if (t.dataset.k) { mark(); const r = p.rows[+t.closest('.v').dataset.i]; r[t.dataset.k] = t.value.replace(/\n/g, ' '); if (t.tagName === 'TEXTAREA') fit(t); store.save(p); hist(); }
  else if (t.id === 'ptitle') { p.title = t.value; store.save(p); }
  else if (t.dataset.f) { p[t.dataset.f] = t.value; store.save(p); }
  else if (t.dataset.s) { const k = t.dataset.s; if (t.type === 'number' && !(t.value && t.checkValidity())) return; setv(k, t.type === 'checkbox' ? t.checked : /range|number/.test(t.type) ? +t.value : t.value); if ($('#o-' + k)) $('#o-' + k).textContent = ar(t.value); if (k === 'size') settings(); }
});
app.addEventListener('keydown', e => {
  const t = e.target, k = t.dataset?.k; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && V.v === 'poem' && k) { e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); return; }
  if (!k || !t.closest('.v') || e.isComposing) return; const i = +t.closest('.v').dataset.i, rs = P().rows;
  if (e.key === 'Enter') { e.preventDefault(); const n = k === 'a' && $('[data-k=b]', t.closest('.v')); if (n) return n.focus(); let j = i + 1; if (j < rs.length && rs[j].t !== 'gap' && M.empty(rs[j])) return $(`.v[data-i="${j}"] [data-k=a]`).focus(); sel = j; edit(r => r.splice(j, 0, M[rs[i].t === 'single' ? 'single' : 'pair']()), [j, 'a']); }
  else if (e.key === 'Backspace' && !t.value && k === 'b') { e.preventDefault(); $('[data-k=a]', t.closest('.v')).focus(); }
  else if (e.key === 'Backspace' && k === 'a' && M.empty(rs[i]) && rs.length > 1) { e.preventDefault(); const q = Math.max(0, i - 1); sel = q; edit(r => r.splice(i, 1), [q, rs[q].t === 'pair' && i ? 'b' : 'a']); }
});
app.addEventListener('paste', e => {
  const t = e.target; if (t.tagName !== 'TEXTAREA' || !t.dataset.k) return; const x = e.clipboardData?.getData('text/plain') || '', l = x.split('\n').filter(s => s.trim());
  if (l.length > 1) { e.preventDefault(); pasteDlg(x); return; }
  const q = M.splitPair(x); if (q && t.dataset.k === 'a' && !t.value) { const i = +t.closest('.v').dataset.i; if (P().rows[i].t === 'pair') { e.preventDefault(); edit(r => { r[i].a = q.a; r[i].b = q.b; }, [i, 'b']); } }
});
store.onChange(w => {
  if (w === 'status') { if ($('#st')) $('#st').textContent = stat(); return; }
  if (document.activeElement?.matches?.('#app input,#app textarea,#app select') || dlg.open) { if (V.v === 'poem') return; }
  render();
});
store.onNeedTap((file, go2) => new Promise(ok => show('الملف جاهز', `<p>${h(file)}</p>`, `<button value="ok" class="pri">حفظ أو مشاركة</button>${CX}`, v => ok(v ? go2() : false))));
if (store.hosted && 'serviceWorker' in navigator && location.protocol.startsWith('http')) { navigator.serviceWorker.register('sw.js').catch(console.warn); navigator.storage?.persist?.(); }
const start = s => { if (s?.V) V = s.V; render(); store.connect(); };
window.claude?.hot?.snapshot?.(() => ({ V }));
window.claude?.hot?.ready ? claude.hot.ready(start) : start(window.claude?.hot?.data);
