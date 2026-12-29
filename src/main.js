import '@fontsource/alexandria/arabic-400.css';
import '@fontsource/alexandria/arabic-600.css';
import '@fontsource/alexandria/arabic-700.css';
import '@fontsource/alexandria/latin-400.css';
import '@fontsource/alexandria/latin-600.css';
import '@fontsource/alexandria/latin-700.css';
import './style.css';
import { isFriday, TZ } from '../shared/day.js';
import { PLANS } from '../shared/plans.js';
import { KAHF, khatmaName, left, streak, wird } from './wird.js';
import * as msg from './messages.js';
import { reminders } from './reminders.js';
import * as store from './store.js';
import * as native from './native.js';
import * as mushaf from './mushaf.js';
import * as update from './update.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const { prefs, savePrefs, today } = store;
let view = 'today', mode = 'join', onSent = null, make = null, S = null;

const dateText = day => new Date(day * 864e5).toLocaleDateString('ar-EG-u-nu-latn', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const timeText = ms => new Date(ms).toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const planKeys = () => Object.keys(PLANS).filter(k => S.khatmas[k]);
const wirdOf = (day = S.day, plan = S.me.plan) => wird(plan, S.khatmas[plan] ?? { day, idx: 0 }, day);
const isDone = () => S.me.reads.includes(S.day);
const kahfMask = () => S.me.kahf[S.day] ?? 0;
const setHtml = (el, html) => { if (el._html !== html) { el.innerHTML = html; el._html = html; } };

let timer;
function note(title, body = '') {
  clearTimeout(timer);
  const e = $('note'); e.hidden = true; void e.offsetWidth;
  e.innerHTML = `<b>${esc(title)}</b>${esc(body)}`; e.hidden = false;
  timer = setTimeout(() => { e.hidden = true; }, 4500);
}
async function tryDo(fn, btn) {
  if (btn) btn.disabled = true;
  try { await fn(); return true; } catch (e) {
    if (e.status === 401) store.signOut();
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
  return Object.entries(PLANS).map(([k, p]) => `<label><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''}><b>${p.name}</b><span class="mute">${p.pages === 2 ? '' : `${p.pages}${p.pages > 10 ? ' صفحة، ' : ' صفحات، '}`}${p.every}${khatmas && !khatmas[k] ? '<br>لسه ما بدأتش، تبدأ مع أول واحد يختارها' : ''}</span></label>`).join('');
}
function setPlans(box, html) {
  if (box._html === html) return;
  box._html = html; box.querySelectorAll('label').forEach(e => e.remove()); box.insertAdjacentHTML('beforeend', html);
}
const STAR = '<polygon points="0,-63 18.5,-44.5 44.5,-44.5 44.5,-18.5 63,0 44.5,18.5 44.5,44.5 18.5,44.5 0,63 -18.5,44.5 -44.5,44.5 -44.5,18.5 -63,0 -44.5,-18.5 -44.5,-44.5 -18.5,-44.5" fill="none" stroke="var(--gold)" stroke-width="1.2"/>';
function kahfText(mask) {
  const k = [0, 1, 2, 3].filter(i => mask >> i & 1).length;
  if (k < 4) return `12 صفحة على 4 أجزاء، خلّصت ${k} من 4`;
  const n = streak(Object.keys(S.me.kahf).filter(d => S.me.kahf[d] === 15).map(Number), S.day, 7);
  return 'خلّصتها، جمعة مباركة' + (n < 2 ? '' : n === 2 ? '. جمعتين ورا بعض' : `. ${n} ${n < 11 ? 'جُمَع' : 'جمعة'} ورا بعض`);
}

function draw() {
  S = store.getState();
  const inside = !!(S && store.getToken());
  $('nav').hidden = !inside;
  for (const v of ['welcome', 'today', 'group', 'set']) $('v-' + v).hidden = v !== (inside ? view : 'welcome');
  native.setPlainTop(inside && view === 'set');
  if (!inside) { if (mushaf.isOpen()) mushaf.close(); native.schedule([]); return drawWelcome(); }
  drawToday(); drawGroup(); drawSettings(); mushaf.refresh();
  document.querySelectorAll('nav button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  native.schedule(reminders({ now: Date.now(), today: S.day, reads: S.me.reads, kahf: S.me.kahf, prefs, wirdOf }));
}

function drawToday() {
  const w = wirdOf(), d = isDone(), friday = isFriday(S.day), now = Math.floor(w.i / w.of * 30);
  $('hi').textContent = 'أهلًا يا ' + S.me.name; $('date').textContent = dateText(S.day);
  $('streak').textContent = streak(S.me.reads, S.day);
  $('offline').hidden = !store.isOffline();
  $('wTitle').textContent = w.title; $('wSub').textContent = w.sub; $('wNo').textContent = khatmaName(S.me.plan, w);
  setHtml($('med'), Array.from({ length: 30 }, (_, i) => `<path class="petal ${i < now || (i === now && d) ? 'on' : i === now ? 'now' : ''}" transform="rotate(${i * 12})" d="M0-66C8-74 9.5-88 0-106C-9.5-88-8-74 0-66Z"/>`).join('') + STAR);
  $('med').setAttribute('aria-label', `تقدّم الختمة: اليوم ${w.i + 1} من ${w.of}`);
  setHtml($('act'), d
    ? '<div class="done">تمّ ورد النهارده، تقبّل الله<button class="txt" data-a="undo">تراجع</button></div><button class="main" data-a="share">شجّع الجروب على واتساب</button><button class="line" data-a="read">اقرا الورد</button>'
    : '<button class="line" data-a="read">اقرا الورد</button><button class="main" data-a="done">تمّ الورد</button>');

  $('kahf').hidden = !friday;
  if (friday) {
    const m = kahfMask();
    $('kInfo').textContent = kahfText(m);
    setHtml($('parts'), [0, 1, 2, 3].map(i => `<button data-k="${i}" aria-pressed="${!!(m >> i & 1)}">${m >> i & 1 ? 'تمّ' : `جزء ${i + 1}`}<span>${KAHF.from + i * 3}-${KAHF.from + 2 + i * 3}</span></button>`).join(''));
  }
  $('sentBy').textContent = S.sent ? `${S.sent.name === S.me.name ? 'أنت بعته' : `اتبعت من ${S.sent.name}`} الساعة ${timeText(S.sent.at)}` : 'لسه محدش بعته النهارده، وأي حد يقدر يبعته';
  $('sendW').textContent = S.sent ? 'ابعته تاني' : 'جهّز رسالة الورد';

  const readers = [...(d ? [{ me: 1, name: S.me.name }] : []), ...S.others.filter(o => o.done)];
  $('facesInfo').textContent = !S.others.length ? 'لسه أنت لوحدك في الجروب، ابعت الكود لأصحابك' : readers.length ? 'قرأوا وردهم النهارده، تقبّل الله منهم' : 'لسه محدش سجّل ورده النهارده، ابدأ أنت';
  setHtml($('faces'), readers.map(x => `<div><span class="face star">${esc([...x.name][0])}</span>${x.me ? 'أنت' : esc(x.name)}</div>`).join(''));
  $('faces').hidden = !readers.length;
  $('cheer').hidden = S.others.every(o => o.done);
  $('cheer').disabled = S.cheered; $('cheer').textContent = S.cheered ? 'وصل تشجيعك' : 'شجّع الباقي';
}

function drawGroup() {
  setHtml($('kh'), `<h1>${esc(S.group.name)}</h1>` + planKeys().map(k => {
    const w = wirdOf(S.day, k);
    return `<div class="k"><b>${khatmaName(k, w)}</b><div class="bar"><i style="width:${(w.i + 1) / w.of * 100}%"></i></div><p>${k === 'juz' || k === 'half' ? `${w.title} من ${w.of}` : `اليوم ${w.i + 1} من ${w.of}، ${w.title}`}، ${left(w)}</p></div>`;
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

function drawSettings() {
  setPlans($('plans'), plansHtml('pl', S.me.plan, S.khatmas));
  const checked = document.querySelector(`[name=pl][value=${S.me.plan}]`); if (checked) checked.checked = true;
  for (const i of ['t1', 't2', 't3']) if (document.activeElement !== $(i)) $(i).value = prefs[i];
  for (const i of ['k1', 'k2', 'emo']) $(i).checked = prefs[i];
  document.querySelectorAll('#theme button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === prefs.theme));
  $('hide').checked = S.me.hide;
  if (document.activeElement !== $('nm')) $('nm').value = S.me.name;
  native.hasPermission().then(ok => { $('permBox').hidden = ok; });
}

function drawWelcome() {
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
  if (mode === 'key' && !/^[0-9a-f]{64}$/.test(v('key'))) return err('المفتاح ناقص أو مش صح، انسخه كامل');
  if (mode !== 'key' && !v('name')) return err('اكتب اسمك');
  if (mode === 'join' && !v('code')) return err('اكتب كود الجروب');
  if (mode === 'groups' && !v('groupName')) return err('اكتب اسم الجروب');
  $('wGo').disabled = true;
  try {
    view = 'today';
    if (mode === 'key') await store.restore(v('key'));
    else if (mode === 'join') await store.enter('join', { name: v('name'), code: v('code'), plan: v('plan') });
    else await store.enter('groups', { name: v('name'), groupName: v('groupName'), plan: v('plan'), juz: at('juz'), half: at('half') });
    $('wf').reset(); scrollTo(0, 0);
    await share();
    note('أهلًا بيك في الجروب', 'هنفكّرك بوردك كل يوم في الميعاد اللي تختاره');
    await native.askPermission(); native.resetSchedule(); draw();
  } catch (x) { err(x.status === 401 ? 'المفتاح ده مش شغال' : x instanceof store.ApiError ? x.message : 'حصلت مشكلة، جرّب تاني'); if (!(x instanceof store.ApiError)) console.error(x); } finally { $('wGo').disabled = false; }
};
const share = () => native.shareWithWorker({ token: store.getToken(), api: store.apiBase });

/* ---------- اليوم ---------- */
$('nav').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.a) return mushaf.open(wirdOf(), S.day, false); if (b) { view = b.dataset.v; draw(); scrollTo(0, 0); } };
const setRead = (day, done) => store.record('/read', { day, done }, s => { s.me.reads = s.me.reads.filter(d => d !== day); if (done) s.me.reads.unshift(day); });
mushaf.setup({ note, isDone: day => !!S?.me.reads.includes(day), done: day => setRead(day, true), toggled: native.readerMode });
$('act').onclick = e => {
  const a = e.target.closest('button')?.dataset.a, day = S.day;
  if (a === 'share') return sheet('رسالة تمّ الورد', dua => msg.doneMsg(S.me.plan, wirdOf(), dua), () => note('تمام', 'رسالتك وصلت الجروب'));
  if (a === 'read') return mushaf.open(wirdOf(), day, true);
  if (a) setRead(day, a === 'done');
};
$('parts').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const day = S.day, mask = kahfMask() ^ 1 << b.dataset.k;
  store.record('/kahf', { day, mask }, s => { s.me.kahf[day] = mask; });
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
for (const i of ['t1', 't2', 't3']) $(i).onchange = e => { prefs[i] = e.target.value; savePrefs(); draw(); };
for (const i of ['k1', 'k2', 'emo']) $(i).onchange = e => { prefs[i] = e.target.checked; savePrefs(); draw(); };
$('theme').onclick = e => { const b = e.target.closest('button'); if (b) { prefs.theme = b.dataset.t; savePrefs(); native.setTheme(prefs.theme); draw(); } };
$('hide').onchange = e => tryDo(() => store.request('PATCH', '/me', { hide: e.target.checked }));
$('nf').onsubmit = async e => { e.preventDefault(); if (await tryDo(() => store.request('PATCH', '/me', { name: $('nm').value }), e.submitter)) { $('nm').blur(); note('اتحفظ'); } };
$('perm').onclick = async () => { if (await native.askPermission()) { native.resetSchedule(); draw(); } else note('افتحها من إعدادات الموبايل', 'التطبيقات، ختمة الصحبة، الإشعارات'); };
$('key').onclick = async () => { try { await navigator.clipboard.writeText(store.getToken()); note('المفتاح اتنسخ', 'الصقه في "حساب قديم" على الموبايل التاني'); } catch { note('ماتمّش', 'النسخ مش متاح على الموبايل ده'); } };
$('leave').onclick = () => $('bye').showModal();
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
  if (S?.cheeredBy.length && !isDone() && cheerSeen !== S.day) {
    cheerSeen = S.day; localStorage.setItem('cheerSeen', S.day); native.shareWithWorker({ cheerSeen: String(S.day) });
    note(`${S.cheeredBy[0]} بيدعيلك بالثبات`, 'خد وردك النهارده');
  }
});
native.setTheme(prefs.theme);
let shown = today();
const refresh = () => { shown = today(); draw(); store.sync(); askUpdate(); };
setInterval(() => { if (shown !== today()) refresh(); }, 30000);
await native.setup({
  onResume: refresh,
  onBack() {
    const open = document.querySelector('dialog[open]');
    if (open) { open.close(); return true; }
    if (mushaf.isOpen()) { mushaf.close(); return true; }
    if (view !== 'today' && store.getToken()) { view = 'today'; draw(); return true; }
    return false;
  },
}).catch(e => console.error('setup', e));
if (store.getToken()) share();
refresh();
