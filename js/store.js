// الحفظ: نسخة على الجهاز دائماً، ومزامنة خاصة بالحساب عندما تتوفر
import { SAMPLE } from './model.js';
const KEY = 'diwani:v1', HK = 'diwani:hist';
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
export const items = read(KEY);
let hist = read(HK), timer, col = null, db = null, base = '', first = false, localOk = true; const dirty = new Set(), busy = new Set(), subs = new Set();
export const state = { sync: 'local' };
export const onChange = f => subs.add(f); const tell = w => subs.forEach(f => f(w));
for (const s of SAMPLE) items[s.id] ||= structuredClone(s);
const flushLocal = () => { clearTimeout(timer); timer = 0; const o = read(KEY); for (const k in items) if (items[k].u > 1 && (items[k].u >= (o[k]?.u || 0))) o[k] = items[k]; try { localStorage.setItem(KEY, JSON.stringify(o)); localOk = true; } catch { localOk = false; } };
export const localSaved = () => localOk;
// تبويبان مفتوحان: يأخذ كل منهما الأحدث من الآخر
addEventListener('storage', e => { if (e.key !== KEY) return; const o = read(KEY); let ch = false; for (const k in o) if ((o[k].u || 0) > (items[k]?.u || 0)) { items[k] = o[k]; ch = true; } if (ch) tell('data'); });
const pref = 'diwani:pref'; let pr = read(pref);
export const get = k => pr[k]; export const setPref = (k, v) => { pr = { ...read(pref), [k]: v }; try { localStorage.setItem(pref, JSON.stringify(pr)); } catch { } };
export const hosted = !window.claude?.use;   // نسخة GitHub: الحفظ على الجهاز فقط
export const needBackup = () => { if (!hosted) return false; const t = pr.backup || 0, own = Object.values(items).filter(i => i.u > 1 && i.kind === 'poem' && !i.del); return own.length > 0 && own.some(i => i.u > t) && Date.now() - Math.max(t, pr.snooze || 0) > 7 * 864e5 && (t || own.length >= 3); };
addEventListener('pagehide', flushLocal); document.addEventListener('visibilitychange', () => { if (document.hidden) { flushLocal(); push(true); } });
let pushT;
export function save(it) {
  it.u = Math.max(Date.now(), (it.u || 0) + 1); items[it.id] = it; dirty.add(it.id);
  if (!timer) timer = setTimeout(flushLocal, 250);
  clearTimeout(pushT); pushT = setTimeout(push, 1200); state.sync = col ? 'saving' : 'local'; tell('status');
}
export const remove = it => save({ id: it.id, kind: it.kind, d: it.d, del: true });
export const diwans = () => Object.values(items).filter(i => i.kind === 'diwan' && !i.del).sort((a, b) => b.u - a.u);
export const poemsOf = d => Object.values(items).filter(i => i.kind === 'poem' && i.d === d && !i.del).sort((a, b) => a.ord - b.ord);
async function push() {
  if (!col || !first) return;
  for (const id of [...dirty]) {
    if (busy.has(id)) continue; const it = items[id]; if (!it) { dirty.delete(id); continue; }
    busy.add(id); const u = it.u;
    try { await db.doc(base + '/' + id).set(JSON.parse(JSON.stringify(it))); if (items[id].u === u) dirty.delete(id); state.err = false; } catch (e) { state.err = true; console.warn(e); }
    busy.delete(id);
  }
  state.sync = state.err ? 'error' : dirty.size ? 'saving' : 'cloud'; tell('status');
  if (dirty.size) { clearTimeout(pushT); pushT = setTimeout(push, state.err ? 15000 : 1200); }
}
export async function connect() {
  if (!window.claude?.use) return;
  try {
    const [d, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!d || !user) return;
    const me = await user.id(); if (!me) return;
    db = d; base = 'data/users/' + me; col = db.collection(base);
    col.onSnapshot(s => {
      let ch = false;
      for (const q of s.docs) { const r = q.data(); if (!r?.id || !r.kind) continue; if (!items[r.id] || (r.u || 0) > (items[r.id].u || 0)) { items[r.id] = structuredClone(r); ch = true; } }
      if (!s.metadata?.fromCache && !first) { first = true; const there = new Map(s.docs.map(q => [q.id, q.data().u || 0])); for (const k in items) if (items[k].u > 1 && (there.get(k) ?? -1) < items[k].u) dirty.add(k); push(); }
      if (ch) { flushLocal(); tell('data'); }
    }, e => { console.warn(e); state.sync = 'error'; tell('status'); });
  } catch (e) { console.warn(e); }
}
// ---- نسخ سابقة لكل قصيدة (على الجهاز) ----
export function snapshot(p) {
  const h = hist[p.id] ||= [], j = JSON.stringify(p.rows); if (h[0]?.j === j) return;
  h.unshift({ t: Date.now(), j, title: p.title }); h.length = Math.min(h.length, 8); try { localStorage.setItem(HK, JSON.stringify(hist)); } catch { }
}
export const history = id => hist[id] || [];
// ---- نسخة احتياطية ----
export const backup = () => JSON.stringify({ app: 'diwani', v: 1, items: Object.values(items).filter(i => !i.del && i.u > 1) }, null, 1);
export function restore(txt) {
  const o = JSON.parse(txt); if (o.app !== 'diwani' || !Array.isArray(o.items)) throw new Error('هذا ليس ملف نسخة احتياطية من ديواني');
  let n = 0, same = 0; for (const i of o.items) { if (!/^[\w-]+$/.test(i?.id || '') || !['diwan', 'poem'].includes(i.kind) || (i.kind === 'poem' && !Array.isArray(i.rows))) continue; const cur = items[i.id]; if (cur && !cur.del && cur.u >= i.u) { same++; continue; } save({ ...i }); n++; } return { n, same };
}
let again = null; export const onNeedTap = f => { again = f; };
export async function saveFile(name, blob) {
  const file = name.replace(/[\\/:*?"<>|]+/g, ' ').trim();
  if (window.claude?.use) {
    const d = await claude.use('downloads'); if (!d) throw new Error('الحفظ كملف غير متاح في هذا العرض. افتح الصفحة وأنت مسجل دخولك في Claude.');
    try { await d.save({ filename: file, data: blob }); return true; } catch (e) { if (e.code === 'declined') return false; throw new Error(e.code === 'rate_limited' ? 'انتظر لحظات ثم حاول مرة أخرى' : 'تعذر حفظ الملف هنا. جرّب فتح الصفحة من المتصفح.'); }
  }
  // على الجوال: قائمة المشاركة (حفظ في الملفات، واتساب…)، وعلى الكمبيوتر: تنزيل مباشر
  const f = new File([blob], file, { type: blob.type || 'application/octet-stream' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; if (e.name === 'NotAllowedError' && again) return again(file, () => saveFile(name, blob)); }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
