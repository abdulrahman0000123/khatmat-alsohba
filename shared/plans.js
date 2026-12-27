// steps = عدد أيام الختمة الواحدة
export const PLANS = {
  two: { name: 'جزئين', pages: 40, steps: 15, every: 'ختمة كل 15 يوم' },
  juz: { name: 'جزء كامل', pages: 20, steps: 30, every: 'ختمة كل شهر' },
  half: { name: 'نصف جزء', pages: 10, steps: 60, every: 'ختمة كل شهرين' },
  qtr: { name: 'ربع جزء', pages: 5, steps: 121, every: 'ختمة كل 4 شهور' },
  light: { name: 'صفحتين', pages: 2, steps: 302, every: 'ختمة كل 10 شهور' },
};
export const isPlan = p => typeof p === 'string' && Object.hasOwn(PLANS, p);
