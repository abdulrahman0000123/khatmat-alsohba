import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cairoDay } from '../shared/day.js';

// localStorage وسيرفر وهميين: مفتاح لكل جروب
const box = new Map();
globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) };
const D = cairoDay(), A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64);
const make = (code, reads = []) => ({ day: D, group: { code, name: code }, me: { reads, kahf: {} }, others: [], cheeredBy: [] });
const server = { [A]: make('WIRD-A', [D - 1]), [B]: make('WIRD-B'), [C]: make('WIRD-C') };
let net = true, puts = [];
globalThis.fetch = async (url, o) => {
  if (!net) throw new TypeError('offline');
  const token = o.headers.authorization?.slice(7), s = server[token], path = url.replace('/api', '');
  if (path === '/join') return Response.json({ token: B, state: server[B] }, { status: 201 });
  if (!s) return Response.json({ error: 'x' }, { status: 401 });
  if (o.method === 'PUT') {
    const b = JSON.parse(o.body); puts.push([s.group.code, path]);
    if (path === '/read') s.me.reads = b.done ? [b.day, ...s.me.reads] : s.me.reads.filter(d => d !== b.day);
    if (path === '/kahf') s.me.kahf[b.day] = b.mask;
  }
  return Response.json(structuredClone(s));
};
// موبايل عليه 1.3 وفيه قراءة لسه ماتبعتتش
box.set('token', JSON.stringify(A)); box.set('state', JSON.stringify(server[A]));
box.set('outbox', JSON.stringify({ '/read:1': { path: '/read', body: { day: D - 2, done: true } } }));
const store = await import('../src/store.js');
const codes = () => store.groups().map(g => g.state.group.code);
const read = (day = D) => store.record('/read', { day, done: true }, s => { s.me.reads.unshift(day); });

test('التحديث من 1.3 بيحافظ على الحساب واللي مستني يتبعت', async () => {
  assert.equal(store.getToken(), A);
  assert.equal(box.has('token'), false);
  await store.sync();
  assert.deepEqual(server[A].me.reads, [D - 2, D - 1]);
});
test('دخول جروب تاني، ونفس الجروب مرتين لأ', async () => {
  await store.enter('join', { code: 'wird-b', name: 'x', plan: 'half' });
  assert.deepEqual([codes(), store.getState().group.code], [['WIRD-A', 'WIRD-B'], 'WIRD-B']);
  await assert.rejects(store.enter('join', { code: ' wird-a ' }), /بالفعل/);
});
test('تمّ الورد في الجروب المفتوح بس، حتى من غير نت', async () => {
  net = false; puts = [];
  await read();
  assert.equal(store.isOffline(), true);
  store.select(A);
  assert.equal(store.getState().me.reads.includes(D), false);
  assert.equal(store.isOffline(), false);
  net = true; await store.sync();
  assert.deepEqual(puts, [['WIRD-B', '/read']]);
  assert.deepEqual([server[A].me.reads.includes(D), server[B].me.reads.includes(D)], [false, true]);
});
test('سورة الكهف بتتسجل في كل الجروبات', async () => {
  await store.record('/kahf', { day: D, mask: 3 }, s => { s.me.kahf[D] = 3; }, true);
  assert.deepEqual([server[A].me.kahf[D], server[B].me.kahf[D]], [3, 3]);
});
test('المفاتيح: أكتر من واحد مرة واحدة، والتالف مايوقفش السليم', async () => {
  assert.deepEqual(store.readKeys(`${C}\n${'d'.repeat(64)} ${C}`), [C, 'd'.repeat(64)]);
  assert.equal(await store.restore([C, 'd'.repeat(64)]), 1);
  assert.deepEqual(codes(), ['WIRD-A', 'WIRD-B', 'WIRD-C']);
  await assert.rejects(store.restore(['d'.repeat(64)]), e => e.status === 401);
});
test('مفتاح اتلغى بيشيل جروبه بس، والخروج من المفتوح بس', async () => {
  store.select(B); delete server[B]; await store.sync();
  assert.deepEqual([codes(), store.getToken()], [['WIRD-A', 'WIRD-C'], A]);
  await store.leave();
  assert.deepEqual(codes(), ['WIRD-C']);
});
