import list from './azkar-data.json';
import regions from './mushaf-regions.json';
import { firstOf, index, pageOf } from './quran.js';

// أذكار الصباح (m) والمساء (e): قراءة وعدّاد، والتقدّم لليوم على الموبايل بس
const $ = id => document.getElementById(id);
const of = kind => list.filter(x => x.when.includes(kind));
let saved = { day: 0 };
try { saved = JSON.parse(localStorage.getItem('azkar')) ?? saved; } catch { /* أول مرة */ }
let kind = 'm', day = 0, changed = () => {};
const counts = (k, d = day) => (saved.day === d && saved[k]) || {};
const left = (x, k = kind) => Math.max(0, x.count - (counts(k)[x.id] ?? 0));

export function progress(k, today) {
  const c = counts(k, today), all = of(k);
  return { n: all.filter(x => (c[x.id] ?? 0) >= x.count).length, of: all.length };
}

// الآيات من صور صفحات المصحف نفسها: سطورها بس، ومن أول الآية لآخرها
function ayat([sura, a, b]) {
  const i = index(sura, a), p = pageOf(i), first = firstOf(p), [l1, right] = regions[p - 1][i - first], [, , l2, end] = regions[p - 1][index(sura, b) - first];
  const lines = Array.from({ length: l2 - l1 + 1 }, (_, n) => {
    const k = l1 + n, r = k === l1 ? Math.max(0, 1000 - right) / 10 : 0, l = k === l2 ? Math.max(0, end) / 10 : 0;
    return `<i style="--k:${n};background-image:url(mushaf/${p}.webp);background-position:0 ${k / 14 * 100}%;clip-path:inset(0 ${r}% 0 ${l}%)"></i>`;
  });
  return `<div class="ayat" role="img" aria-label="من المصحف، صفحة ${p}" style="--n:${l2 - l1}">${lines.join('')}</div>`;
}
const countText = n => n ? `${n}` : 'تمّ';
const card = x => `<article data-i="${x.id}" class="${left(x) ? '' : 'read'}">${x.text ? `<p class="dhikr">${x.text}</p>` : ''}${x.quran ? ayat(x.quran) : ''}${x.note ? `<p class="mute">${x.note}</p>` : ''}
<div class="foot"><details><summary>التخريج</summary><p class="mute">${x.source}</p></details><button class="cnt" aria-label="${left(x) ? `فاضل ${left(x)}` : 'تمّ'}">${countText(left(x))}</button></div></article>`;

function head() {
  const p = progress(kind, day);
  $('zInfo').textContent = p.n === p.of ? 'تمّت، تقبّل الله' : `${p.n} من ${p.of}`;
  $('zBar').value = p.n; $('zBar').max = p.of;
  document.querySelectorAll('#zTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind));
  $('zAgain').hidden = !p.n;
}
function draw() { $('zList').innerHTML = of(kind).map(card).join(''); head(); }

export function setup(onChange) { changed = onChange; }
export function open(k, today) { kind = k; day = today; draw(); scrollTo(0, 0); }

$('zTabs').onclick = e => { const b = e.target.closest('button'); if (b) open(b.dataset.k, day); };
$('zList').onclick = e => {
  const el = e.target.closest('article'); if (!el || e.target.closest('details')) return;
  const x = list.find(d => d.id === +el.dataset.i); if (!left(x)) return;
  if (saved.day !== day) saved = { day };
  (saved[kind] ??= {})[x.id] = x.count - left(x) + 1;
  localStorage.setItem('azkar', JSON.stringify(saved));
  const n = left(x), b = el.querySelector('.cnt');
  b.textContent = countText(n); b.setAttribute('aria-label', n ? `فاضل ${n}` : 'تمّ');
  if (!n) { el.classList.add('read'); el.nextElementSibling?.scrollIntoView({ block: 'start', behavior: 'smooth' }); head(); changed(); }
};
$('zAgain').onclick = () => { if (saved.day === day) delete saved[kind]; localStorage.setItem('azkar', JSON.stringify(saved)); draw(); scrollTo(0, 0); changed(); };
