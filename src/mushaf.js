import regions from './mushaf-regions.json';
import { COUNTS, SURAS } from './mushaf-data.js';
import { firstOf, index, lastOf, pageOf, ref } from './quran.js';
import { hizbOf, juzStart } from './wird.js';

// قارئ المصحف. كل صفحة صورة فيها 15 شريط، شريط لكل سطر، عشان السطور تتوزع على طول أي شاشة
const $ = id => document.getElementById(id);
const LINES = 15, PAGES = 604;
const pages = $('mPages'), root = $('v-mushaf');
let saved = { page: 1, stops: {} };
try { saved = { ...saved, ...JSON.parse(localStorage.getItem('mushaf')) }; } catch { /* أول مرة */ }
const save = () => localStorage.setItem('mushaf', JSON.stringify(saved));

// w ورد اليوم day وقت الفتح: لو القراءة عدّت نص الليل يفضل نفس الورد ونفس اليوم
let page = 1, w = null, day = 0, key = '', host = null;
// علامة "وقفت هنا" لكل جروب لوحده، عشان كل جروب ليه ورده
const stop = () => saved.stops[key];
export const isOpen = () => !root.hidden;

const sign = i => { const r = ref(i); return `${r.name} ${r.aya}`; };
const slots = Array.from({ length: PAGES }, () => pages.appendChild(document.createElement('section')));
const lines = p => Array.from({ length: LINES }, (_, k) => `<i style="--k:${k};background-image:url(mushaf/${p}.webp);background-position:0 ${k / (LINES - 1) * 100}%"></i>`).join('');

function marks(p) {
  const first = firstOf(p), out = [];
  for (const [kind, i] of [['from', w?.from], ['to', w?.to], ['stop', stop()?.i]]) {
    const at = regions[p - 1][i - first];
    if (!at) continue;
    const [a, x, b, y] = at;
    for (let k = a; k <= b; k++) {
      const right = k === a ? x : 1000, left = k === b ? y : 0;
      out.push(`<i class="${kind}${k === a ? ' first' : ''}${k === b ? ' last' : ''}" style="--k:${k};left:${left / 10}%;width:${(right - left) / 10}%"></i>`);
    }
  }
  return out.join('');
}
function fillPage(p) {
  const s = slots[p - 1];
  if (!s.firstChild) {
    s.innerHTML = `<div class="sheet"><div class="hl"></div><div class="ink">${lines(p)}</div></div>`;
    s.setAttribute('role', 'img'); s.setAttribute('aria-label', `صفحة ${p}، من ${sign(firstOf(p))} إلى ${sign(lastOf(p))}`);
  }
  s.querySelector('.hl').innerHTML = marks(p);
}

function drawPage() {
  slots.forEach((s, i) => { if (Math.abs(i + 1 - page) > 2) { if (s.firstChild) s.replaceChildren(); } else fillPage(i + 1); });
  const first = firstOf(page), last = lastOf(page), a = ref(first).name, b = ref(last).name, hizb = hizbOf(last);
  $('mSura').textContent = a === b ? a : `${a} - ${b}`;
  $('mPage').textContent = page;
  $('mJuz').textContent = `جزء ${Math.ceil(hizb / 2)}، حزب ${hizb}`;
  drawInfo();
}
function drawInfo() {
  const from = w && pageOf(w.from), to = w && pageOf(w.to), inside = w && page >= from && page <= to;
  $('mInfo').textContent = !w ? '' : inside ? `صفحة ${page - from + 1} من ${to - from + 1} في وردك` : 'بره ورد النهارده';
  const has = i => i != null && pageOf(i) === page;
  $('mKey').innerHTML = [['from', w?.from, 'بداية الورد'], ['to', w?.to, 'نهاية الورد'], ['stop', stop()?.i, 'وقفت هنا']]
    .map(([k, i, t]) => has(i) ? `<span class="${k}">${t}</span>` : '').join('');
  const done = host.isDone(day);
  $('mDone').hidden = !inside || page !== to; $('mDone').disabled = done; $('mDone').textContent = done ? 'تمّ، تقبّل الله' : 'تمّ الورد';
  $('mWird').hidden = !w || page === from;
  $('mStop').hidden = !stop() || has(stop().i);
  $('mHint').hidden = !!stop();
}
export const refresh = () => { if (isOpen()) drawInfo(); };

/* ---------- التقليب ---------- */
const place = () => { pages.scrollLeft = -(page - 1) * pages.clientWidth; };
function go(p) {
  page = Math.min(PAGES, Math.max(1, p)); saved.page = page; save();
  drawPage(); place(); slots[page - 1].scrollTop = 0; tools(false);
}
pages.onscroll = () => {
  if (!isOpen() || !pages.clientWidth || width !== pages.clientWidth) return;
  const p = Math.min(PAGES, Math.max(1, Math.round(-pages.scrollLeft / width) + 1));
  if (p !== page) { page = p; saved.page = p; save(); drawPage(); tools(false); }
};
// تدوير الموبايل: نفضل على نفس الصفحة
let width = 0;
new ResizeObserver(() => { if (isOpen() && pages.clientWidth) { place(); width = pages.clientWidth; } }).observe(pages);
addEventListener('keydown', e => {
  if (!isOpen() || $('mIndex').open) return;
  const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
  if (step) { e.preventDefault(); go(page + step); }
});

/* ---------- اللمس: لمسة للأدوات، ودوسة مطوّلة لعلامة "وقفت هنا" ---------- */
const tools = on => { $('mTools').hidden = !on; };
function ayahAt(x, y) {
  const s = slots[page - 1].querySelector('.sheet')?.getBoundingClientRect();
  if (!s) return null;
  const cell = s.width * CELL, k = Math.round((y - s.top - cell * MID) / ((s.height - cell) / (LINES - 1))), at = (x - s.left) / s.width * 1000;
  const n = regions[page - 1].findIndex(([a, r, b, l]) => k >= a && k <= b && (k > a || at <= r) && (k < b || at >= l));
  return n < 0 ? null : firstOf(page) + n;
}
const CELL = 44 / 253, MID = 22.5 / 44; // ارتفاع الشريط من عرض الصفحة، ومكان نص السطر فيه (scripts/mushaf.py)
let press = null;
const cancel = () => { clearTimeout(press?.t); press = null; };
pages.onpointerdown = e => {
  cancel();
  if (!e.isPrimary || e.button) return;
  press = { x: e.clientX, y: e.clientY, t: setTimeout(() => {
    const i = ayahAt(press.x, press.y); press = null;
    if (i === null) return;
    const off = stop()?.i === i;
    if (off) delete saved.stops[key]; else saved.stops[key] = { i, day }; save(); drawPage();
    host.note(off ? 'اتشالت العلامة' : 'وقفت هنا', off ? '' : `${sign(i)}. العلامة على موبايلك أنت بس`);
  }, 500) };
};
pages.onpointermove = e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancel(); };
pages.onpointercancel = cancel;
pages.onpointerup = () => { if (press) { cancel(); tools($('mTools').hidden); } };
pages.oncontextmenu = e => e.preventDefault();

/* ---------- الفهرس ---------- */
const row = (v, n, name, p) => `<button data-i="${v}"><span>${n}</span><b>${name}</b><span>${p}</span></button>`;
function openIndex() {
  const box = $('mList');
  if (!box.firstChild) {
    box.innerHTML = `<div data-t="sura">${SURAS.map((s, i) => row(index(i + 1, 1), i + 1, s, pageOf(index(i + 1, 1)))).join('')}</div>
      <div data-t="juz" hidden>${Array.from({ length: 30 }, (_, i) => row(juzStart(i + 1), i + 1, sign(juzStart(i + 1)), pageOf(juzStart(i + 1)))).join('')}</div>`;
  }
  $('mNo').value = ''; $('mIndex').showModal();
  const sura = ref(lastOf(page)).sura, juz = Math.ceil(hizbOf(lastOf(page)) / 2);
  for (const [t, n] of [['sura', sura], ['juz', juz]])
    [...box.querySelector(`[data-t=${t}]`).children].forEach((b, i) => { if (i + 1 === n) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  show('sura');
}
function show(t) {
  document.querySelectorAll('#mTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t));
  for (const d of $('mList').children) d.hidden = d.dataset.t !== t;
  $('mList').querySelector('div:not([hidden]) [aria-current]')?.scrollIntoView({ block: 'center' });
}
$('mTop').onclick = openIndex;
$('mFind').onclick = openIndex;
$('mTabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.t); };
$('mList').onclick = e => { const b = e.target.closest('button'); if (b) { $('mIndex').close(); go(pageOf(+b.dataset.i)); } };
$('mGo').onsubmit = e => { e.preventDefault(); $('mIndex').close(); go(+$('mNo').value); };
$('mClose').onclick = () => $('mIndex').close();

/* ---------- الدخول والخروج ---------- */
$('mBack').onclick = () => close();
$('mWird').onclick = () => go(pageOf(w.from));
$('mStop').onclick = () => go(pageOf(stop().i));
$('mDone').onclick = () => host.done(day);

export function setup(h) { host = h; }
// toWird: من زرار الورد، بيفتح على علامة "وقفت هنا" لو حديثة وجوه الورد، وإلا على أوله
export function open(wird, today, toWird, group, at) {
  w = wird; day = today; key = group;
  if (saved.stop) saved.stops[key] = saved.stop; // علامة من 1.3 قبل ما يبقى فيه أكتر من جروب
  delete saved.stop;
  const s = stop(), fresh = s && today - s.day < 7 && s.i >= w.from && s.i <= w.to;
  root.hidden = false; document.body.classList.add('reading'); host.toggled(true);
  width = pages.clientWidth;
  go(at ? at : toWird ? pageOf(fresh ? s.i : w.from) : saved.page);
  tools(!saved.seen); saved.seen = true; save();
}
export function close() { root.hidden = true; document.body.classList.remove('reading'); slots.forEach(s => s.replaceChildren()); host.toggled(false); }
