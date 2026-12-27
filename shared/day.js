// اليوم واحد لكل الجروب: بتوقيت القاهرة، مهما كان توقيت الموبايل
export const TZ = 'Africa/Cairo';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

export function cairoDay(ms = Date.now()) {
  const p = Object.fromEntries(fmt.formatToParts(ms).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day) / 864e5;
}
// 1970-01-01 كان خميس
export const weekday = day => (day + 4) % 7;
export const isFriday = day => weekday(day) === 5;
