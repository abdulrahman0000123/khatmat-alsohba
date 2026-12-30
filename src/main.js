import '@fontsource/alexandria/arabic-400.css';
import '@fontsource/alexandria/arabic-600.css';
import '@fontsource/alexandria/arabic-700.css';
import '@fontsource/alexandria/latin-400.css';
import '@fontsource/alexandria/latin-600.css';
import '@fontsource/alexandria/latin-700.css';
import '@fontsource/amiri/arabic-400.css';
import '@fontsource/reem-kufi/arabic-400.css';
import './style.css';
import * as intro from './intro.js';
import { isFriday } from '../shared/day.js';
import { PLANS } from '../shared/plans.js';
import { KAHF, khatmaName, left, parts, streak, wird } from './wird.js';
import { CITIES, hijri, METHODS, PRAYERS, times } from './prayer.js';
import * as msg from './messages.js';
import { reminders } from './reminders.js';
import * as store from './store.js';
import * as native from './native.js';
import * as mushaf from './mushaf.js';
import * as azkar from './azkar.js';
import * as update from './update.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const { prefs, savePrefs, today } = store;
let view = 'today', mode = 'join', onSent = null, make = null, S = null;

const dateText = day => new Date(day * 864e5).toLocaleDateString('ar-EG-u-nu-latn', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const timeText = ms => new Date(ms).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
// اسم الصلاة كفاية عن ص وم
const clock = ms => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s*[AP]M/i, '');
const planKeys = () => Object.keys(PLANS).filter(k => S.khatmas[k]);
const wirdIn = (s, day, plan = s.me.plan) => wird(plan, s.khatmas[plan] ?? { day, idx: 0 }, day);
const wirdOf = (day = S.day, plan = S.me.plan) => wirdIn(S, day, plan);
const isDone = () => S.me.reads.includes(S.day);
// سورة الكهف قراءة واحدة في كل الجروبات
function kahfAll() { const all = {}; for (const g of store.groups()) for (const [d, m] of Object.entries(g.state.me.kahf)) all[d] |= m; return all; }
const kahfMask = () => kahfAll()[S.day] ?? 0;
const setHtml = (el, html) => { if (el._html !== html) { el.innerHTML = html; el._html = html; } };

let timer;
async function note(title, body = '') {
  await intro.done;
  clearTimeout(timer);
  const e = $('note'); e.hidden = true; void e.offsetWidth;
  e.innerHTML = `<b>${esc(title)}</b>${esc(body)}`; e.hidden = false;
  timer = setTimeout(() => { e.hidden = true; }, 4500);
}
async function tryDo(fn, btn) {
  if (btn) btn.disabled = true;
  try { await fn(); return true; } catch (e) {
    note('ماتمّش', e instanceof store.ApiError ? e.message : 'حصلت مشكلة، جرّب تاني');
    if (!(e instanceof store.ApiError)) console.error(e);
    draw(); return false;
  } finally { if (btn) btn.disabled = false; }
}

/* ---------- رسايل واتساب ---------- */
const link = () => { $('wa').href = 'https://api.whatsapp.com/send?text=' + encodeURIComponent($('msg').value); };
function fill() { const m = make(msg.nextStead(prefs)); savePrefs(); $('msg').value = prefs.emo ? m : msg.stripEmoji(m); link(); }
function sheet(title, build, done, dua = true) {
  $('sT').textContent = title; $('again').hidden = !dua; make = build; onSent = done;
  fill(); $('sheet').showModal(); $('sheet').scrollTop = 0;
}

/* ---------- الرسم ---------- */
function plansHtml(name, cur, khatmas) {
  return Object.entries(PLANS).map(([k, p]) => `<label><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''}><b>${p.name}</b><span class="mute">${p.pages === 2 ? '' : `${p.pages}${p.pages > 10 ? ' صفحة، ' : ' صفحات، '}`}${p.every}${khatmas && !khatmas[k] ? '. لسه ما بدأتش' : ''}</span></label>`).join('');
}
function setPlans(box, html) {
  if (box._html === html) return;
  box._html = html; box.querySelectorAll('label').forEach(e => e.remove()); box.insertAdjacentHTML('beforeend', html);
}
const STAR = '<polygon points="0,-63 18.5,-44.5 44.5,-44.5 44.5,-18.5 63,0 44.5,18.5 44.5,44.5 18.5,44.5 0,63 -18.5,44.5 -44.5,44.5 -44.5,18.5 -63,0 -44.5,-18.5 -44.5,-44.5 -18.5,-44.5" fill="none" stroke="var(--gold)" stroke-width="1.2"/>';
function kahfText(mask) {
  const k = [0, 1, 2, 3].filter(i => mask >> i & 1).length;
  if (k < 4) return `12 صفحة على 4 أجزاء، خلّصت ${k} من 4`;
  const all = kahfAll(), n = streak(Object.keys(all).filter(d => all[d] === 15).map(Number), S.day, 7);
  return 'خلّصتها، جمعة مباركة' + (n < 2 ? '' : n === 2 ? '. جمعتين ورا بعض' : `. ${n} ${n < 11 ? 'جُمَع' : 'جمعة'} ورا بعض`);
}

let shownGroup = null;
function draw() {
  S = store.getState();
  const inside = !!(S && store.getToken()), v = inside ? view : 'add';
  $('nav').hidden = !inside || v === 'add' || v === 'azkar'; $('bar').hidden = $('nav').hidden;
  for (const [id, on] of [['welcome', 'add'], ['today', 'today'], ['group', 'group'], ['set', 'set'], ['azkar', 'azkar'], ['ramadan', 'ramadan']]) $('v-' + id).hidden = v !== on;
  // الجروب اللي المصحف مفتوح عليه اتشال: نقفله عشان "تمّ الورد" مايتسجلش في غيره
  if (shownGroup !== store.getToken()) { shownGroup = store.getToken(); $('fix').open = false; if (mushaf.isOpen()) mushaf.close(); }
  if (!inside) { native.schedule([]); return drawWelcome(false); }
  if (v === 'add') drawWelcome(true);
  drawBar(); drawToday(); drawGroup(); drawSettings(); mushaf.refresh();
  document.querySelectorAll('nav button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const groups = store.groups().map(g => ({ name: g.state.group.name, reads: g.state.me.reads, wirdOf: d => wirdIn(g.state, d) }));
  const full = k => { const p = azkar.progress(k, S.day); return p.n === p.of; };
  native.schedule(reminders({ now: Date.now(), today: S.day, groups, kahf: kahfAll(), prefs, times: d => times(d, prefs), azkar: { m: full('m'), e: full('e') } }));
}

function drawBar() {
  const list = store.groups(), box = $('gs'), html = list.map(g => {
    const done = g.state.me.reads.includes(g.state.day);
    return `<button data-g="${g.token}" aria-pressed="${g.token === store.getToken()}" class="${done ? 'ok' : ''}"><span>${esc(g.state.group.name)}</span><i role="img" aria-label="${done ? 'تمّ ورده' : 'لسه ورده'}"></i></button>`;
  }).join('');
  if (box._html === html) return;
  setHtml(box, html);
  box.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function drawToday() {
  const w = wirdOf(), d = isDone(), friday = isFriday(S.day), now = Math.floor(w.i / w.of * 30);
  $('hi').textContent = 'أهلًا يا ' + S.me.name; $('date').textContent = dateText(S.day); $('hijri').textContent = hijri(S.day, prefs.hijri);
  $('streak').textContent = streak(S.me.reads, S.day);
  $('offline').hidden = !store.isOffline();
  $('wTitle').textContent = w.title; $('wSub').textContent = w.sub; $('wNo').textContent = khatmaName(S.me.plan, w); $('wNow').textContent = w.i + 1; $('wOf').textContent = `من ${w.of}`;
  setHtml($('med'), Array.from({ length: 30 }, (_, i) => `<path class="petal ${i < now || (i === now && d) ? 'on' : i === now ? 'now' : ''}" transform="rotate(${i * 12})" d="M0-66C8-74 9.5-88 0-106C-9.5-88-8-74 0-66Z"/>`).join('') + STAR);
  $('med').setAttribute('aria-label', `تقدّم الختمة: اليوم ${w.i + 1} من ${w.of}`);
  setHtml($('act'), d
    ? '<div class="done">تمّ ورد النهارده، تقبّل الله<button class="txt" data-a="undo">تراجع</button></div><button class="line" data-a="read">اقرا الورد</button><button class="main" data-a="share">بشّر الجروب</button>'
    : '<button class="line" data-a="read">اقرا الورد</button><button class="main" data-a="done">تمّ الورد</button>');
  const evening = new Date().getHours() >= 15 || new Date().getHours() < 3;
  setHtml($('azkar'), [['m', 'أذكار الصباح'], ['e', 'أذكار المساء']].map(([k, t]) => { const p = azkar.progress(k, S.day);
    return `<button data-k="${k}" class="az ${(k === 'e') === evening ? 'now' : ''}"><b>${t}</b><span>${p.n === p.of ? 'تمّت' : p.n ? `${p.n} من ${p.of}` : `${p.of} ذكر`}</span></button>`; }).join(''));

  drawPrayer();
  $('kahf').hidden = !friday;
  if (friday) {
    const m = kahfMask();
    $('kInfo').textContent = kahfText(m);
    setHtml($('parts'), [0, 1, 2, 3].map(i => `<button data-k="${i}" aria-pressed="${!!(m >> i & 1)}">${m >> i & 1 ? 'تمّ' : `جزء ${i + 1}`}<span>${KAHF.from + i * 3}-${KAHF.from + 2 + i * 3}</span></button>`).join(''));
  }
  $('sentBy').textContent = S.sent ? `${S.sent.name === S.me.name ? 'أنت بعته' : `اتبعت من ${S.sent.name}`} الساعة ${timeText(S.sent.at)}` : 'لسه محدش بعته النهارده';
  $('sendW').textContent = S.sent ? 'ابعته تاني' : 'ابعته';

  const readers = [...(d ? [{ me: 1, name: S.me.name }] : []), ...S.others.filter(o => o.done)];
  $('facesInfo').textContent = !S.others.length ? 'لسه أنت لوحدك في الجروب، ابعت الكود لأصحابك' : readers.length ? 'قرأوا وردهم النهارده، تقبّل الله منهم' : 'لسه محدش سجّل ورده النهارده، ابدأ أنت';
  setHtml($('faces'), readers.map(x => `<div><span class="face star">${esc([...x.name][0])}</span>${x.me ? 'أنت' : esc(x.name)}</div>`).join(''));
  $('faces').hidden = !readers.length;
  $('cheer').hidden = S.others.every(o => o.done);
  $('cheer').disabled = S.cheered; $('cheer').textContent = S.cheered ? 'وصل تشجيعك' : 'شجّع الباقي';
}

// المواقيت ونصيب كل صلاة من ورد الجروب المفتوح
function drawPrayer() {
  const t = times(S.day, prefs), now = Date.now(), keys = Object.keys(PRAYERS), share = parts(wirdOf());
  const next = keys.find(k => t[k] > now), at = next ? t[next] : times(S.day + 1, prefs).fajr, min = Math.ceil((at - now) / 6e4);
  $('pInfo').textContent = `${prefs.city}، ${PRAYERS[next ?? 'fajr']} بعد ${min >= 60 ? `${Math.floor(min / 60)} س و` : ''}${min % 60} د`; $('pHead').textContent = prefs.split ? 'الصلاة وورد كل صلاة' : 'مواقيت الصلاة';
  setHtml($('pray'), keys.map((k, i) => { const p = share[i], on = prefs.split && p.n;
    return `<button data-p="${on ? p.from : ''}" aria-label="${PRAYERS[k]} ${timeText(t[k])}${on ? `، وردها من صفحة ${p.from} لـ ${p.to}` : ''}" ${on ? '' : 'disabled'} class="${k === next ? 'now' : ''}"><b>${PRAYERS[k]}</b><span>${clock(t[k])}</span>${prefs.split ? `<i>${on ? `${p.from}${p.n > 1 ? `-${p.to}` : ''}` : ' '}</i>` : ''}</button>`; }).join(''));
}

function drawGroup() {
  setHtml($('kh'), planKeys().map(k => {
    const w = wirdOf(S.day, k);
    return `<div class="k"><p><b>${khatmaName(k, w)}</b><span>${k === 'juz' || k === 'half' ? `${w.title} من ${w.of}` : `اليوم ${w.i + 1} من ${w.of}، ${w.title}`}</span></p><div class="bar"><i style="width:${(w.i + 1) / w.of * 100}%"></i></div><p>${left(w)}</p></div>`;
  }).join(''));
  const inTop = S.top.some(x => x.me);
  const row = (x, n) => `<div class="row ${x.me ? 'me' : ''}">${n ? `<span class="n star">${n}</span>` : '<span></span>'}<div><b>${esc(x.name)}${x.me ? ' (أنت)' : ''}</b><div class="mute">${x.pc === null ? 'نسبتك تبدأ تتحسب من أول ورد' : !n && S.me.hide ? 'نسبتك ظاهرة لك أنت بس' : PLANS[x.plan].name}</div><div class="t"><i style="width:${x.pc ?? 0}%"></i></div></div><b class="pc">${x.pc === null ? '' : `${x.pc}%`}</b></div>`;
  setHtml($('rank'), S.top.map((x, i) => row(x, i + 1)).join('') + (inTop ? '' : row(S.mine)));
  $('code').textContent = S.group.code;
  $('fix').hidden = !S.group.owner;
  if (S.group.owner && !$('fix').open) fixForm();
}
function fixForm(plan = S.me.plan) {
  const f = $('ff'), w = wirdOf(S.day, plan);
  setHtml($('fPlan'), planKeys().map(k => `<option value="${k}">${PLANS[k].name}</option>`).join(''));
  f.plan.value = plan; f.no.value = w.no; f.part.value = w.i + 1; f.part.max = w.of;
  $('fLabel').textContent = plan === 'juz' ? 'الجزء' : plan === 'half' ? 'الحزب' : 'اليوم رقم';
}

const hm = t => t && new Date(`2000-01-01T${t}`).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
const clocks = list => list.filter(Boolean).map(hm).join('، ') || 'مقفول';
function drawSettings() {
  $('t1Row').hidden = prefs.split; $('sCity').textContent = prefs.city;
  if (!$('city').options.length) {
    $('city').innerHTML = Object.keys(CITIES).map(c => `<option>${c}</option>`).join('');
    $('method').innerHTML = '<option value="auto">حسب المدينة</option>' + Object.entries(METHODS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
    $('adj').innerHTML = Object.entries(PRAYERS).map(([k, n]) => `<label class="field">${n}<input type="number" data-k="${k}" min="-60" max="60" inputmode="numeric"></label>`).join('');
  }
  for (const i of ['city', 'method', 'hijri']) $(i + (i === 'hijri' ? 'Adj' : '')).value = prefs[i];
  for (const e of $('adj').querySelectorAll('input')) if (document.activeElement !== e) e.value = prefs.adj[e.dataset.k] ?? 0;
  $('sG').textContent = `في ${S.group.name}`; $('sPlan').textContent = PLANS[S.me.plan].name;
  $('sWird').textContent = prefs.split ? 'بعد كل صلاة' : clocks([prefs.t1, prefs.t2]); $('sAz').textContent = clocks([prefs.am && prefs.amT, prefs.pm && prefs.pmT]);
  setPlans($('plans'), plansHtml('pl', S.me.plan, S.khatmas));
  const checked = document.querySelector(`[name=pl][value=${S.me.plan}]`); if (checked) checked.checked = true;
  for (const i of ['t1', 't2', 't3', 'amT', 'pmT']) if (document.activeElement !== $(i)) $(i).value = prefs[i];
  for (const i of ['k1', 'k2', 'emo', 'am', 'pm', 'split', 'hanafi']) $(i).checked = prefs[i];
  document.querySelectorAll('#theme button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === prefs.theme));
  $('hide').checked = S.me.hide;
  if (document.activeElement !== $('nm')) $('nm').value = S.me.name;
  native.hasPermission().then(ok => { $('permBox').hidden = ok; });
}

function drawWelcome(adding) {
  $('wHead').textContent = adding ? 'جروب تاني' : 'مداومة';
  $('wLead').textContent = adding ? 'هيبقى له ورده وأصحابه، وتبدّل بينهم من فوق' : 'ورد يومي مع أصحابك، وتذكير يثبّتك عليه';
  $('wBack').hidden = !adding;
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
  document.querySelectorAll('#wf [data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(mode); });
  if (!$('wp').querySelector('label')) setPlans($('wp'), plansHtml('plan', 'juz'));
}

/* ---------- الدخول ---------- */
$('modes').onclick = e => { const b = e.target.closest('button'); if (b) { mode = b.dataset.m; $('wErr').hidden = true; drawWelcome(); } };
$('wf').noValidate = true;
$('wf').onsubmit = async e => {
  e.preventDefault();
  const f = new FormData($('wf')), v = k => (f.get(k) ?? '').trim(), err = t => { $('wErr').textContent = t; $('wErr').hidden = false; };
  $('wErr').hidden = true;
  const at = k => v(k + 'No') || v(k + 'Part') ? { no: Number(v(k + 'No')), part: Number(v(k + 'Part')) } : undefined;
  const keys = store.readKeys(v('key'));
  if (mode === 'key' && !keys.length) return err('المفتاح ناقص أو مش صح، انسخه كامل');
  if (mode !== 'key' && !v('name')) return err('اكتب اسمك');
  if (mode === 'join' && !v('code')) return err('اكتب كود الجروب');
  if (mode === 'groups' && !v('groupName')) return err('اكتب اسم الجروب');
  $('wGo').disabled = true;
  try {
    let bad = 0;
    if (mode === 'key') bad = await store.restore(keys);
    else if (mode === 'join') await store.enter('join', { name: v('name'), code: v('code'), plan: v('plan') });
    else await store.enter('groups', { name: v('name'), groupName: v('groupName'), plan: v('plan'), juz: at('juz'), half: at('half') });
    view = 'today'; $('wf').reset(); draw(); scrollTo(0, 0);
    await share();
    if (bad) note('فيه مفتاح ماشتغلش', 'باقي جروباتك رجعت، وده ممكن تكون خرجت منه');
    else note(`أهلًا بيك في ${S.group.name}`, 'هنفكّرك بوردك كل يوم في الميعاد اللي تختاره');
    await native.askPermission(); native.resetSchedule(); draw();
  } catch (x) { err(x.status === 401 ? 'المفتاح ده مش شغال' : x instanceof store.ApiError ? x.message : 'حصلت مشكلة، جرّب تاني'); if (!(x instanceof store.ApiError)) console.error(x); } finally { $('wGo').disabled = false; }
};
const share = () => native.shareWithWorker({ tokens: store.tokens().join(','), token: null, api: store.apiBase });
$('wBack').onclick = () => { view = 'today'; draw(); scrollTo(0, 0); };
$('gAdd').onclick = () => { view = 'add'; mode = 'join'; $('wErr').hidden = true; $('wf').elements.name.value ||= S.me.name; draw(); scrollTo(0, 0); };
$('gs').onclick = e => { const b = e.target.closest('button'); if (b) { store.select(b.dataset.g); scrollTo(0, 0); } };

/* ---------- اليوم ---------- */
$('nav').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.a) return mushaf.open(wirdOf(), S.day, false, S.group.code); if (b) { view = b.dataset.v; draw(); scrollTo(0, 0); } };
const setRead = (day, done) => store.record('/read', { day, done }, s => { s.me.reads = s.me.reads.filter(d => d !== day); if (done) s.me.reads.unshift(day); });
mushaf.setup({ note, isDone: day => !!S?.me.reads.includes(day), done: day => setRead(day, true), toggled: native.readerMode });
$('act').onclick = e => {
  const a = e.target.closest('button')?.dataset.a, day = S.day;
  if (a === 'share') return sheet('رسالة تمّ الورد', dua => msg.doneMsg(S.me.plan, wirdOf(), dua), () => note('تمام', 'رسالتك وصلت الجروب'));
  if (a === 'read') return mushaf.open(wirdOf(), day, true, S.group.code);
  if (a) setRead(day, a === 'done');
};
azkar.setup(() => draw());
$('azkar').onclick = e => { const b = e.target.closest('button'); if (b) { view = 'azkar'; draw(); azkar.open(b.dataset.k, S.day); } };
$('pray').onclick = e => { const p = +e.target.closest('button')?.dataset.p; if (p) mushaf.open(wirdOf(), S.day, true, S.group.code, p); };
$('pSet').onclick = () => { view = 'set'; $('prayBox').open = true; draw(); $('prayBox').scrollIntoView({ block: 'center' }); };
$('zBack').onclick = () => { view = 'today'; draw(); scrollTo(0, 0); };
$('parts').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const day = S.day, mask = kahfMask() ^ 1 << b.dataset.k;
  store.record('/kahf', { day, mask }, s => { s.me.kahf[day] = mask; }, true);
};
$('kShare').onclick = () => sheet('رسالة سورة الكهف', dua => msg.kahfMsg(kahfMask() === 15, dua), () => note('جزاك الله خيرًا', 'رسالة سورة الكهف وصلت الجروب'));
$('sendW').onclick = () => sheet('رسالة ورد النهارده',
  dua => msg.wirdMsg(dateText(S.day), planKeys().map(plan => ({ plan, w: wirdOf(S.day, plan) })), isFriday(S.day), dua),
  () => { store.record('/sent', { day: S.day }, s => { s.sent = { name: s.me.name, at: Date.now() }; }); note('جزاك الله خيرًا', 'الباقي هيشوف إن ورد النهارده اتبعت'); });
$('cheer').onclick = () => { store.record('/cheer', { day: S.day }, s => { s.cheered = true; }); note('وصل تشجيعك', 'اللي لسه ماقرأش هيوصله إن فيه حد بيدعيله بالثبات'); };

/* ---------- الجروب ---------- */
$('invite').onclick = () => sheet('دعوة للجروب', () => msg.inviteMsg(S.group.name, S.group.code), () => note('تمام', 'أول ما يدخل الكود هيظهر معاكم'), false);
$('fPlan').onchange = e => fixForm(e.target.value);
$('ff').onsubmit = async e => {
  e.preventDefault(); const f = $('ff');
  if (await tryDo(() => store.request('PUT', '/khatma', { plan: f.plan.value, no: +f.no.value, part: +f.part.value }), e.submitter)) { $('fix').open = false; note('اتظبطت', 'الورد اتغير عند كل الجروب'); }
};

/* ---------- تذكيراتي ---------- */
$('plans').onchange = async e => {
  const plan = e.target.value, isNew = !S.khatmas[plan];
  if (await tryDo(() => store.request('PATCH', '/me', { plan })) && isNew) note('بدأت ' + khatmaName(plan, wirdOf()), 'أنت أول واحد فيها، وهتظهر في رسالة الجروب من النهارده');
  document.querySelector('[name=pl]:checked')?.focus();
};
for (const i of ['t1', 't2', 't3', 'amT', 'pmT']) $(i).onchange = e => { prefs[i] = e.target.value; savePrefs(); draw(); };
for (const i of ['k1', 'k2', 'emo', 'am', 'pm', 'split', 'hanafi']) $(i).onchange = e => { prefs[i] = e.target.checked; savePrefs(); draw(); };
for (const i of ['city', 'method']) $(i).onchange = e => { prefs[i] = e.target.value; savePrefs(); draw(); };
$('hijriAdj').onchange = e => { prefs.hijri = +e.target.value; savePrefs(); draw(); };
$('adj').onchange = e => { const v = Math.max(-60, Math.min(60, Math.round(+e.target.value) || 0)); prefs.adj = { ...prefs.adj, [e.target.dataset.k]: v }; e.target.value = v; savePrefs(); draw(); };
$('theme').onclick = e => { const b = e.target.closest('button'); if (b) { prefs.theme = b.dataset.t; savePrefs(); native.setTheme(prefs.theme); draw(); } };
$('hide').onchange = e => tryDo(() => store.request('PATCH', '/me', { hide: e.target.checked }));
$('nf').onsubmit = async e => { e.preventDefault(); if (await tryDo(() => store.request('PATCH', '/me', { name: $('nm').value }), e.submitter)) { $('nm').blur(); note('اتحفظ'); } };
$('perm').onclick = async () => { if (await native.askPermission()) { native.resetSchedule(); draw(); } else note('افتحها من إعدادات الموبايل', 'التطبيقات، مداومة، الإشعارات'); };
$('key').onclick = async () => { try { await navigator.clipboard.writeText(store.tokens().join('\n')); note('المفتاح اتنسخ', 'فيه كل جروباتك. الصقه في "حساب قديم" على الموبايل التاني'); } catch { note('ماتمّش', 'النسخ مش متاح على الموبايل ده'); } };
$('leave').onclick = () => { $('bT').textContent = `تخرج من ${S.group.name}؟`; $('bye').showModal(); };
$('byeNo').onclick = () => $('bye').close();
$('byeYes').onclick = async e => { if (await tryDo(store.leave, e.target)) { view = 'today'; share(); scrollTo(0, 0); } $('bye').close(); };

/* ---------- الشيت والتنبيه ---------- */
$('note').onclick = () => { $('note').hidden = true; };
$('msg').oninput = link;
$('again').onclick = () => { fill(); $('msg').scrollTop = $('msg').scrollHeight; };
$('close').onclick = () => $('sheet').close();
$('sent').onclick = () => { $('sheet').close(); onSent?.(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('msg').value); $('copy').textContent = 'اتنسخت'; } catch { $('msg').select(); $('copy').textContent = 'انسخ المحدد'; }
  setTimeout(() => { $('copy').textContent = 'نسخ الرسالة'; }, 1800);
};

/* ---------- التحديث ---------- */
let fresh = null, loading = false;
// بيسأل مرة في اليوم، ومش وسط القراءة ولا فوق شباك مفتوح
async function askUpdate() {
  if (loading) return;
  fresh = await update.check() ?? fresh;
  await intro.done;
  if (!fresh || loading || mushaf.isOpen() || document.querySelector('dialog[open]') || +localStorage.getItem('updateLater') === today()) return;
  $('uT').textContent = `نسخة ${fresh.version} نزلت`;
  $('uInfo').textContent = `حجمها ${fresh.mb} ميجا، وبياناتك هتفضل زي ما هي. أول مرة الموبايل هيطلب تسمح للتطبيق بالتثبيت، اسمح وارجع`;
  $('up').showModal();
}
$('uYes').onclick = async () => {
  loading = true; $('uYes').hidden = true; $('uNo').textContent = 'إلغاء'; $('uBar').hidden = false; $('uBar').value = 0;
  $('uInfo').textContent = 'بينزّل...';
  try {
    await update.install(fresh.url, pc => { $('uBar').value = pc; $('uInfo').textContent = pc < 100 ? `بينزّل ${pc}%` : 'بيتثبّت. لو الموبايل سألك وافق، وبعد ما التطبيق يقفل افتحه تاني'; });
  } catch (e) { $('uInfo').textContent = update.ERRORS[e.code] ?? 'التحديث اتلغى'; }
  loading = false; $('uYes').hidden = false; $('uNo').textContent = 'بعدين'; $('uBar').hidden = true;
};
$('uNo').onclick = () => $('up').close();
$('up').onclose = () => { if (loading) update.cancel(); localStorage.setItem('updateLater', today()); };

/* ---------- التشغيل ---------- */
let cheerSeen = +localStorage.getItem('cheerSeen');
store.onChange(() => {
  draw();
  share(); // جروب دخل أو خرج: التشجيع في الخلفية يسأل عن الموجود بس
  const g = store.groups().find(x => x.state.cheeredBy.length && !x.state.me.reads.includes(x.state.day));
  if (g && cheerSeen !== g.state.day) {
    cheerSeen = g.state.day; localStorage.setItem('cheerSeen', cheerSeen); native.shareWithWorker({ cheerSeen: String(cheerSeen) });
    note(`${g.state.cheeredBy[0]} بيدعيلك بالثبات`, `خد وردك النهارده في ${g.state.group.name}`);
  }
});
native.setTheme(prefs.theme);
let shown = today();
const refresh = () => { shown = today(); draw(); store.sync(); askUpdate(); };
setInterval(() => { if (shown !== today()) refresh(); else if (S && view === 'today' && !document.hidden) drawPrayer(); }, 30000);
await native.setup({
  onResume: refresh,
  onReminder: intro.skip,
  onBack() {
    if (intro.playing()) { intro.skip(); return true; }
    const open = document.querySelector('dialog[open]');
    if (open) { open.close(); return true; }
    if (mushaf.isOpen()) { mushaf.close(); return true; }
    if (view !== 'today' && store.getToken()) { view = 'today'; draw(); return true; }
    return false;
  },
}).catch(e => console.error('setup', e));
share();
refresh();
