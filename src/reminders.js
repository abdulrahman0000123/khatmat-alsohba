import { isFriday, weekday } from '../shared/day.js';

// غروب الشمس في القاهرة (معادلات NOAA)، بالملي ثانية UTC. الدقة حوالي دقيقتين
export function maghrib(day, lat = 30.0444, lon = 31.2357) {
  const rad = Math.PI / 180, yday = day - Date.UTC(new Date(day * 864e5).getUTCFullYear(), 0, 1) / 864e5;
  const g = 2 * Math.PI / 365 * (yday + 0.25);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  return day * 864e5 + (720 - 4 * (lon - ha) - eq) * 6e4;
}

// الساعة اللي المستخدم اختارها بتوقيت موبايله
function at(day, hhmm) {
  const d = new Date(day * 864e5), [h, m] = hhmm.split(':').map(Number);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m).getTime();
}

export const DAYS_AHEAD = 30;
// كل التذكيرات الجاية. بتتجدد كل ما التطبيق يتفتح أو حاجة تتغير
export function reminders({ now, today, reads, kahf, prefs, wirdOf }) {
  const out = [], add = (day, k, time, title, body) => { if (time > now) out.push({ id: day * 10 + k, title, body, at: time }); };
  for (let d = today; d < today + DAYS_AHEAD; d++) {
    if (!reads.includes(d)) {
      const w = wirdOf(d);
      if (prefs.t1) add(d, 1, at(d, prefs.t1), 'وردك مستنيك', `${w.title}، ${w.sub}. خد وردك وثبّت قلبك`);
      if (prefs.t2) add(d, 2, at(d, prefs.t2), 'لسه فيه وقت لوردك', `${w.title}، ${w.sub}. ولو صفحة واحدة، المهم المداومة`);
    }
    if (weekday(d) === 4 && prefs.k1) add(d, 3, maghrib(d) + 15 * 6e4, 'ليلة الجمعة', 'سورة الكهف 12 صفحة، ممكن تبدأ فيها من دلوقتي');
    if (isFriday(d) && kahf[d] !== 15) {
      if (prefs.t3) add(d, 4, at(d, prefs.t3), 'سورة الكهف', 'جمعة مباركة، 12 صفحة بس وتخلّصها قبل المغرب');
      if (prefs.k2) add(d, 5, maghrib(d) - 90 * 6e4, 'سورة الكهف', 'فاضل ساعة ونص على المغرب، لحّق اللي فاضل منها');
    }
  }
  return out;
}
