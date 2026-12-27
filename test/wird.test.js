import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wird, left, streak } from '../src/wird.js';
import { maghrib, reminders } from '../src/reminders.js';
import { inviteMsg, stripEmoji } from '../src/messages.js';
import { PLANS } from '../shared/plans.js';

const D = Date.UTC(2026, 11, 27) / 864e5;
test('ورد 27 ديسمبر 2026 زي النموذج', () => {
  const j = wird('juz', { day: D, idx: 48 * 30 + 27 }, D), h = wird('half', { day: D, idx: 29 * 60 + 27 }, D);
  assert.deepEqual([j.no, j.title, j.sub], [49, 'الجزء 28', 'ص 542 لـ 561']);
  assert.deepEqual([h.no, h.title, h.sub], [30, 'الحزب 28', 'ص 272 لـ 282']);
  assert.equal(wird('juz', { day: D, idx: 48 * 30 + 27 }, D + 3).no, 50);
  assert.equal(left(j), 'فاضل يومين بعد النهارده');
});
test('كل ختمة بتغطي المصحف من 1 لـ 604', () => {
  for (const [p, { steps }] of Object.entries(PLANS)) {
    assert.match(wird(p, { day: 0, idx: 0 }, 0).lines.join(' '), /صفحة 1 /);
    assert.match(wird(p, { day: 0, idx: 0 }, steps - 1).lines.join(' '), / 604/);
    assert.equal(wird(p, { day: 0, idx: 0 }, steps).no, 2);
  }
});
test('أيام ورا بعض', () => {
  assert.equal(streak([10, 9, 8, 6], 10), 3);
  assert.equal(streak([9, 8], 10), 2);
  assert.equal(streak([8], 10), 0);
  assert.equal(streak([14, 7], 21, 7), 2);
});
test('مغرب القاهرة', () => {
  const near = (d, h, m) => assert.ok(Math.abs(maghrib(d) - (d * 864e5 + (h * 60 + m) * 6e4)) < 4 * 6e4, new Date(maghrib(d)).toISOString());
  near(D, 15, 3);                               // 5:03 م شتوي
  near(Date.UTC(2026, 5, 21) / 864e5, 16, 59);  // 7:59 م صيفي
});
test('التذكيرات: تقف لليوم اللي اتقرا، والكهف خميس وجمعة', () => {
  const base = { now: D * 864e5, today: D, reads: [], kahf: {}, prefs: { t1: '20:00', t2: '22:30', t3: '09:00', k1: true, k2: true }, wirdOf: () => ({ title: 'x', sub: 'y' }) };
  const all = reminders(base), day = l => l.filter(n => Math.floor(n.id / 10) === D);
  assert.equal(day(all).length, 2);
  assert.equal(new Set(all.map(n => n.id)).size, all.length);
  assert.equal(day(reminders({ ...base, reads: [D] })).length, 0);
  assert.deepEqual(all.filter(n => n.id % 10 > 2).slice(0, 3).map(n => n.id - D * 10), [43, 54, 55]);
  assert.equal(reminders({ ...base, kahf: { [D + 5]: 15 } }).some(n => n.id === (D + 5) * 10 + 4), false);
});
test('رسالة الدعوة فيها لينك التحميل والكود، كل واحد في سطر لوحده', () => {
  const lines = stripEmoji(inviteMsg('الصحبة', 'WIRD-ABC234')).split('\n');
  assert.ok(lines.includes('https://github.com/abdulrahman0000123/khatmat-alsohba/releases/latest/download/khatmat-alsohba.apk'));
  assert.ok(lines.includes('WIRD-ABC234'));
});
