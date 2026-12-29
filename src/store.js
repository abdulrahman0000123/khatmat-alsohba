import { cairoDay } from '../shared/day.js';

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const apiBase = BASE;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const today = () => cairoDay();
export const prefs = { t1: '20:00', t2: '22:30', t3: '09:00', k1: true, k2: true, emo: false, theme: 'auto', ...load('prefs', {}) };
export const savePrefs = () => keep('prefs', prefs);

let token = load('token', null), state = load('state', null), outbox = load('outbox', {}), offline = false;
let changed = () => {};
export const onChange = f => { changed = f; };
export const getToken = () => token;
export const isOffline = () => offline;

// حالة يوم قديم محفوظة: اللي يخص الجروب النهارده يبقى فاضي لحد ما نجيب الجديد
export function getState() {
  const t = today();
  if (state && state.day !== t)
    state = { ...state, day: t, sent: null, cheered: false, cheeredBy: [], others: state.others.map(o => ({ ...o, done: false })) };
  return state;
}

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
async function call(method, path, body, auth = token) {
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

function setState(s) { state = s; keep('state', s); changed(); }
function setSession(t, s) { token = t; keep('token', t); outbox = {}; keep('outbox', outbox); setState(s); }
export function signOut() {
  token = state = null; outbox = {};
  for (const k of ['token', 'state', 'outbox']) localStorage.removeItem(k);
  changed();
}

export async function enter(kind, body) { const r = await call('POST', `/${kind}`, body, null); setSession(r.token, r.state); }
export async function restore(key) { setSession(key, await call('GET', '/state', null, key)); }
export async function leave() { await call('DELETE', '/me'); signOut(); }

// حاجات محتاجة نت (الاسم، الختمة، الترتيب)
export async function request(method, path, body) { await sync(); setState(await call(method, path, body)); }

// حاجات بتتسجل فورًا حتى من غير نت، وتتبعت لما يرجع. آخر قيمة لكل يوم هي اللي بتتبعت
export function record(path, body, apply) {
  outbox[`${path}:${body.day}`] = { path, body }; keep('outbox', outbox);
  const s = structuredClone(getState()); apply(s); setState(s);
  return sync();
}

let running = null, again = false;
export function sync() {
  if (!token) return Promise.resolve();
  if (running) { again = true; return running; }
  return running = (async () => {
    try {
      do {
        again = false;
        const mine = token;
        for (const [k, op] of Object.entries(outbox)) {
          try { await call('PUT', op.path, op.body); } catch (e) {
            // مرفوض نهائيًا (يوم قديم مثلًا) يتشال، وأي عطل مؤقت يستنى
            if (e.status === 401 || e.status < 400 || e.status >= 500 || e.status === 429) throw e;
          }
          if (outbox[k] === op) { delete outbox[k]; keep('outbox', outbox); }
        }
        const s = await call('GET', '/state');
        offline = false;
        // لو المستخدم داس على حاجة أثناء الطلب، الرد ده قديم
        if (token === mine && !again && !Object.keys(outbox).length) setState(s); else again = !!token;
      } while (again);
    } catch (e) {
      if (e.status === 401) signOut(); else { offline = true; changed(); }
    } finally { running = null; }
  })();
}
