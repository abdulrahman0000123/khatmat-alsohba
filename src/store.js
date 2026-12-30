import { cairoDay } from '../shared/day.js';

const BASE = (import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '');
export const apiBase = BASE;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const today = () => cairoDay();
export const prefs = { t1: '20:00', t2: '22:30', t3: '09:00', k1: true, k2: true, emo: false, theme: 'auto', am: false, amT: '06:30', pm: false, pmT: '17:00', split: true, city: 'القاهرة', method: 'auto', hanafi: false, adj: {}, hijri: 0, ...load('prefs', {}) };
export const savePrefs = () => keep('prefs', prefs);

// كل جروب حساب لوحده عند السيرفر: مفتاحه وحالته واللي مستني يتبعت. لحد 1.3 كان فيه حساب واحد بس
const old = load('token', null);
let accounts = load('accounts', null) ?? (old ? [{ token: old, state: load('state', null), outbox: load('outbox', {}) }] : []);
let active = load('active', null);
const persist = () => { keep('accounts', accounts); keep('active', active); };
persist();
for (const k of ['token', 'state', 'outbox']) localStorage.removeItem(k);

const offline = new Set();
let changed = () => {};
export const onChange = f => { changed = f; };
const current = () => accounts.find(a => a.token === active) ?? accounts[0];
export const getToken = () => current()?.token ?? null;
export const tokens = () => accounts.map(a => a.token);
export const isOffline = () => offline.has(getToken());

// حالة يوم قديم محفوظة: اللي يخص الجروب النهارده يبقى فاضي لحد ما نجيب الجديد
function stateOf(acc) {
  const t = today(), s = acc?.state;
  if (s && s.day !== t)
    acc.state = { ...s, day: t, sent: null, cheered: false, cheeredBy: [], others: s.others.map(o => ({ ...o, done: false })) };
  return acc?.state ?? null;
}
export const getState = () => stateOf(current());
// كل الجروبات بالترتيب اللي دخلها بيه
export const groups = () => accounts.filter(a => a.state).map(a => ({ token: a.token, state: stateOf(a) }));
export function select(token) { active = token; persist(); changed(); }

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
async function call(method, path, body, auth) {
  let r;
  try {
    r = await fetch(`${BASE}/api${path}`, {
      method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000),
      headers: { ...(body && { 'content-type': 'application/json' }), ...(auth && { authorization: `Bearer ${auth}` }) },
    });
  } catch { throw new ApiError(0, 'مفيش نت دلوقتي، جرّب تاني'); }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw new ApiError(r.status || 500, data?.error ?? 'حصلت مشكلة، جرّب تاني');
  return data;
}

const alive = acc => accounts.includes(acc);
function setState(acc, s) { if (!alive(acc)) return; acc.state = s; persist(); changed(); }
function add(token, state) {
  const same = accounts.find(a => a.token === token);
  if (same) same.state = state; else accounts.push({ token, state, outbox: {} });
}
function drop(acc) {
  accounts = accounts.filter(a => a !== acc); offline.delete(acc.token);
  if (active === acc.token) active = accounts[0]?.token ?? null;
  persist(); changed();
}
// مفتاح مابقاش شغال يشيل جروبه بس، والباقي مكانه
async function own(acc, method, path, body) {
  try { return await call(method, path, body, acc.token); } catch (e) { if (e.status === 401) drop(acc); throw e; }
}

export async function enter(kind, body) {
  if (kind === 'join' && accounts.some(a => a.state?.group.code === body.code.trim().toUpperCase())) throw new ApiError(409, 'أنت في الجروب ده بالفعل');
  const r = await call('POST', `/${kind}`, body, null);
  add(r.token, r.state); select(r.token);
}
// النص فيه مفتاح أو أكتر، واحد لكل جروب. بيرجّع عدد اللي ماشتغلش
export const readKeys = text => [...new Set(text.match(/\b[0-9a-f]{64}\b/g) ?? [])];
export async function restore(keys) {
  const got = await Promise.allSettled(keys.map(k => call('GET', '/state', null, k)));
  const ok = keys.filter((k, i) => got[i].status === 'fulfilled');
  if (!ok.length) throw got[0].reason;
  keys.forEach((k, i) => { if (got[i].value) add(k, got[i].value); });
  select(ok[0]);
  return keys.length - ok.length;
}
export async function leave() { const acc = current(); await own(acc, 'DELETE', '/me'); drop(acc); }

// حاجات محتاجة نت (الاسم، الختمة، الترتيب)
export async function request(method, path, body) { const acc = current(); await syncOne(acc); setState(acc, await own(acc, method, path, body)); }

// حاجات بتتسجل فورًا حتى من غير نت، وتتبعت لما يرجع. آخر قيمة لكل يوم هي اللي بتتبعت.
// في الجروب المفتوح بس، إلا سورة الكهف فهي واحدة في كل الجروبات
export function record(path, body, apply, everywhere = false) {
  const list = everywhere ? accounts.filter(a => a.state) : [current()];
  for (const acc of list) {
    acc.outbox[`${path}:${body.day}`] = { path, body };
    const s = structuredClone(stateOf(acc)); apply(s); acc.state = s;
  }
  persist(); changed();
  return Promise.all(list.map(syncOne));
}

export const sync = () => Promise.all(accounts.map(syncOne));
const running = new Map(), again = new Set();
function syncOne(acc) {
  if (running.has(acc)) { again.add(acc); return running.get(acc); }
  const job = (async () => {
    try {
      do {
        again.delete(acc);
        for (const [k, op] of Object.entries(acc.outbox)) {
          try { await call('PUT', op.path, op.body, acc.token); } catch (e) {
            // مرفوض نهائيًا (يوم قديم مثلًا) يتشال، وأي عطل مؤقت يستنى
            if (e.status === 401 || e.status < 400 || e.status >= 500 || e.status === 429) throw e;
          }
          if (acc.outbox[k] === op) { delete acc.outbox[k]; persist(); }
        }
        const s = await call('GET', '/state', null, acc.token);
        offline.delete(acc.token);
        // لو المستخدم داس على حاجة أثناء الطلب، الرد ده قديم
        if (!again.has(acc) && !Object.keys(acc.outbox).length) setState(acc, s); else again.add(acc);
      } while (again.has(acc) && alive(acc));
    } catch (e) {
      if (!alive(acc)) return;
      if (e.status === 401) drop(acc); else { offline.add(acc.token); changed(); }
    } finally { running.delete(acc); again.delete(acc); }
  })();
  running.set(acc, job);
  return job;
}
