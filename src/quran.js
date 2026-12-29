import { COUNTS, PAGE_START, SURAS } from './mushaf-data.js';

// كل آية ليها ترتيب واحد من 0 لـ 6235
export const TOTAL = COUNTS.reduce((a, b) => a + b);
const FIRST = COUNTS.reduce((a, n) => [...a, a.at(-1) + n], [0]);
// آخر خانة قيمتها أقل من أو تساوي v
export function lastAt(list, v) {
  let a = 0, b = list.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (list[m] <= v) a = m; else b = m - 1; }
  return a;
}
export const index = (sura, aya) => FIRST[sura - 1] + aya - 1;
export function ref(i) { const s = lastAt(FIRST, i); return { sura: s + 1, name: SURAS[s], aya: i - FIRST[s] + 1 }; }
export const pageOf = i => lastAt(PAGE_START, i) + 1;
export const firstOf = page => PAGE_START[page - 1];
export const lastOf = page => (PAGE_START[page] ?? TOTAL) - 1;
