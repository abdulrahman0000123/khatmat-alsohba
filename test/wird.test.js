import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wird, left, streak } from '../src/wird.js';
import { maghrib, reminders } from '../src/reminders.js';
import { inviteMsg, stripEmoji } from '../src/messages.js';
import { PLANS } from '../shared/plans.js';
import { newer } from '../src/version.js';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { firstOf, lastOf, pageOf, ref, TOTAL } from '../src/quran.js';
import { PAGE_START, SURAS } from '../src/mushaf-data.js';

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
test('بيانات المصحف كاملة', () => {
  assert.equal(SURAS.length, 114);
  assert.equal(TOTAL, 6236);
  assert.equal(PAGE_START.length, 604);
  assert.ok(PAGE_START.every((v, i) => !i || v > PAGE_START[i - 1]));
  assert.deepEqual([ref(0).name, ref(TOTAL - 1).name, ref(TOTAL - 1).aya, pageOf(TOTAL - 1)], ['الفاتحة', 'الناس', 6, 604]);
});
test('أوراد كل ختمة ورا بعض بتغطي كل الآيات من غير فجوة ولا تكرار', () => {
  for (const [p, { steps }] of Object.entries(PLANS)) {
    let next = 0;
    for (let i = 0; i < steps; i++) {
      const w = wird(p, { day: 0, idx: 0 }, i);
      assert.equal(w.from, next, `${p} يوم ${i + 1}`);
      assert.ok(w.to >= w.from);
      next = w.to + 1;
    }
    assert.equal(next, TOTAL);
  }
});
test('الورد اللي بيخلص في نص صفحة: الآية والصفحة صح', () => {
  const juz = n => wird('juz', { day: 0, idx: n - 1 }, 0), at = i => { const r = ref(i); return [r.sura, r.aya, pageOf(i)]; };
  assert.deepEqual([at(juz(6).from), at(juz(6).to), juz(6).sub], [[4, 148, 102], [5, 81, 121], 'ص 102 لـ 121']);
  assert.deepEqual([3, 10, 25].map(n => [...at(juz(n).to), juz(n).lines[1]]), [
    [3, 92, 62, 'من صفحة 42 إلى 62'], [9, 92, 201, 'من صفحة 182 إلى 201'], [45, 37, 502, 'من صفحة 482 إلى 502']]);
  assert.equal(wird('two', { day: 0, idx: 2 }, 0).sub, 'ص 82 لـ 121');
  assert.deepEqual(at(wird('half', { day: 0, idx: 27 }, 0).to), [16, 128, 281]);
});
test('كل صفحة: صورتها سليمة وكل آية ليها مكان عليها', () => {
  const read = f => fs.readFileSync(new URL(f, import.meta.url)), sums = JSON.parse(read('../scripts/mushaf-sums.json')), regions = JSON.parse(read('../src/mushaf-regions.json'));
  assert.equal(regions.length, 604);
  for (let p = 1; p <= 604; p++) {
    assert.equal(createHash('sha256').update(read(`../public/mushaf/${p}.webp`)).digest('hex').slice(0, 16), sums[p], `صفحة ${p}`);
    const list = regions[p - 1];
    assert.equal(list.length, lastOf(p) - firstOf(p) + 1);
    list.forEach(([a, x, b, y], i) => {
      assert.ok(a >= 0 && b < 15 && (a < b || (a === b && x > y)) && x <= 1010 && y >= 0, `صفحة ${p} آية ${i}`);
      if (i) assert.ok(a > list[i - 1][2] || (a === list[i - 1][2] && x === list[i - 1][3]), `صفحة ${p} آية ${i}`);
    });
  }
});
test('مقارنة أرقام النسخ', () => {
  assert.deepEqual([newer('v1.3', '1.2'), newer('v1.10', '1.9'), newer('v2.0', '1.9.5'), newer('v1.2', '1.2'), newer('v1.1', '1.2'), newer('v1.2', '1.2.0')], [true, true, true, false, false, false]);
});
