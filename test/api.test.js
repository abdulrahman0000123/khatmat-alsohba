import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import worker from '../worker/index.js';
import { cairoDay, weekday } from '../shared/day.js';

const SUN = Date.UTC(2026, 11, 27, 10), DAY = 864e5;
let proxy, env, allow = true;
before(async () => {
  proxy = await getPlatformProxy({ persist: false });
  env = { DB: proxy.env.DB, LIMIT: { limit: async () => ({ success: allow }) } };
  const sql = fs.readFileSync(new URL('../worker/migrations/0001_init.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
  for (const s of sql.split(';').map(s => s.trim()).filter(Boolean)) await env.DB.prepare(s).run();
  mock.timers.enable({ apis: ['Date'], now: SUN });
});
after(async () => { mock.timers.reset(); await proxy.dispose(); });

async function api(method, path, body, token) {
  const r = await worker.fetch(new Request('http://x/api' + path, {
    method, body: body && JSON.stringify(body), headers: token ? { authorization: 'Bearer ' + token } : {},
  }), env);
  return { status: r.status, ...(await r.json()) };
}
const make = (o = {}) => api('POST', '/groups', { groupName: 'الصحبة', name: 'أحمد', plan: 'juz', ...o });
const join = (code, name, plan = 'juz') => api('POST', '/join', { code, name, plan });

test('اليوم بتوقيت القاهرة', () => {
  const d = cairoDay(SUN);
  assert.equal(weekday(d), 0);
  assert.equal(cairoDay(Date.UTC(2026, 11, 27, 21, 59)), d);
  assert.equal(cairoDay(Date.UTC(2026, 11, 27, 22, 0)), d + 1);
});

test('إنشاء جروب في نص ختمة، والانضمام بالكود', async () => {
  const a = await make({ juz: { no: 49, part: 28 }, half: { no: 30, part: 28 } });
  assert.equal(a.status, 201);
  assert.equal(a.state.khatmas.juz.idx, 48 * 30 + 27);
  assert.equal(a.state.khatmas.half.idx, 29 * 60 + 27);
  const code = a.state.group.code;
  assert.match(code, /^WIRD-[A-Z2-9]{6}$/);
  const b = await join(code.toLowerCase(), 'محمود');
  assert.equal(b.state.group.owner, false);
  assert.deepEqual(b.state.others, [{ name: 'أحمد', done: false }]);
  assert.equal((await join(code, 'محمود')).status, 409);
  assert.equal((await join('WIRD-XXXXXX', 'علي')).status, 404);
  assert.equal((await make({ juz: { no: 1, part: 31 } })).status, 400);
  assert.equal((await api('PUT', '/khatma', { plan: 'juz', no: 1, part: 1 }, b.token)).status, 403);
  assert.equal((await api('PUT', '/khatma', { plan: 'juz', no: 2, part: 1 }, a.token)).khatmas.juz.idx, 30);
});

test('حماية الدخول والمدخلات', async () => {
  assert.equal((await api('GET', '/state')).status, 401);
  assert.equal((await api('GET', '/state', null, 'f'.repeat(64))).status, 401);
  assert.equal((await make({ name: ' ' })).status, 400);
  assert.equal((await make({ plan: 'constructor' })).status, 400);
  allow = false;
  assert.equal((await make()).status, 429);
  allow = true;
});

test('القراءة والالتزام والإخفاء', async () => {
  const a = await make(), d = a.state.day;
  const b = await join(a.state.group.code, 'محمود');
  assert.equal(a.state.mine.pc, null);
  let s = await api('PUT', '/read', { day: d, done: true }, a.token);
  assert.equal(s.mine.pc, 100);
  assert.equal((await api('PUT', '/read', { day: d + 1, done: true }, a.token)).status, 400);
  assert.equal((await api('PUT', '/read', { day: d - 1, done: true }, a.token)).status, 400);

  mock.timers.setTime(SUN + 2 * DAY);
  s = await api('GET', '/state', null, a.token);
  assert.equal(s.mine.pc, 50); // يوم من يومين، والنهارده لسه مش محسوب
  s = await api('PUT', '/read', { day: d + 1, done: true }, a.token); // مزامنة متأخرة
  assert.equal(s.mine.pc, 100);
  assert.deepEqual(s.me.reads, [d + 1, d]);
  await api('PATCH', '/me', { hide: true }, a.token);
  s = await api('GET', '/state', null, b.token);
  assert.deepEqual(s.top.map(x => x.name), ['محمود']);
  assert.equal(JSON.stringify(s).includes('"pc":100'), false);
  s = await api('PUT', '/read', { day: d, done: false }, a.token);
  assert.deepEqual(s.me.reads, [d + 1]);
  mock.timers.setTime(SUN);
});

test('ختمة جديدة بتبدأ مع أول واحد وتتلغي لو رجع فيها', async () => {
  const a = await make();
  let s = await api('PATCH', '/me', { plan: 'two' }, a.token);
  assert.deepEqual(Object.keys(s.khatmas), ['two']);
  s = await api('PATCH', '/me', { plan: 'light' }, a.token);
  assert.deepEqual(s.khatmas.light, { day: s.day, idx: 0 });
  await api('PUT', '/read', { day: s.day, done: true }, a.token);
  s = await api('PATCH', '/me', { plan: 'qtr' }, a.token);
  assert.deepEqual(Object.keys(s.khatmas), ['qtr']);
  await join(s.group.code, 'محمود', 'qtr');
  s = await api('PATCH', '/me', { plan: 'juz' }, a.token);
  assert.deepEqual(Object.keys(s.khatmas).sort(), ['juz', 'qtr']);
});

test('الكهف يوم الجمعة بس', async () => {
  const a = await make(), d = a.state.day;
  assert.equal((await api('PUT', '/kahf', { day: d, mask: 1 }, a.token)).status, 400);
  mock.timers.setTime(SUN + 5 * DAY);
  const s = await api('PUT', '/kahf', { day: d + 5, mask: 15 }, a.token);
  assert.equal(s.me.kahf[d + 5], 15);
  mock.timers.setTime(SUN);
});

test('التشجيع يوصل للي لسه ماقرأش بس، والورد المبعوت يظهر للكل', async () => {
  const a = await make(), d = a.state.day, b = await join(a.state.group.code, 'محمود');
  assert.equal((await api('PUT', '/cheer', { day: d }, a.token)).cheered, true);
  assert.equal((await api('GET', '/cheer', null, a.token)).cheer, false);
  assert.equal((await api('GET', '/cheer', null, b.token)).cheer, true);
  await api('PUT', '/read', { day: d, done: true }, b.token);
  assert.equal((await api('GET', '/cheer', null, b.token)).cheer, false);
  await api('PUT', '/sent', { day: d }, a.token);
  assert.equal((await api('GET', '/state', null, b.token)).sent.name, 'أحمد');
});

test('الخروج بيمسح البيانات وينقل ملكية الجروب', async () => {
  const a = await make(), d = a.state.day, b = await join(a.state.group.code, 'محمود');
  await api('PUT', '/read', { day: d, done: true }, a.token);
  assert.equal((await api('DELETE', '/me', null, a.token)).status, 200);
  assert.equal((await api('GET', '/state', null, a.token)).status, 401);
  const s = await api('GET', '/state', null, b.token);
  assert.equal(s.group.owner, true);
  assert.deepEqual(s.others, []);
  await api('DELETE', '/me', null, b.token);
  assert.equal((await join(a.state.group.code, 'علي')).status, 404);
});
