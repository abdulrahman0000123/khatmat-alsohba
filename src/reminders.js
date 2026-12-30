import { isFriday, weekday } from '../shared/day.js';
import { PRAYERS } from './prayer.js';
import { pagesText, parts } from './wird.js';

// الساعة اللي المستخدم اختارها بتوقيت موبايله
function at(day, hhmm) {
  const d = new Date(day * 864e5), [h, m] = hhmm.split(':').map(Number);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m).getTime();
}

export const DAYS_AHEAD = 30, AFTER_PRAYER = 10;
const span = p => p.from === p.to ? `ص ${p.from}` : `ص ${p.from} لـ ${p.to}`;
// كل التذكيرات الجاية. بتتجدد كل ما التطبيق يتفتح أو حاجة تتغير
// groups: [{ name, reads, wirdOf }]. إشعار واحد في الميعاد، فيه كل جروب لسه ورده ماخلصش
export function reminders({ now, today, groups, kahf, prefs, times, azkar = {} }) {
  const out = [], add = (day, k, time, title, body, more) => { if (time > now) out.push({ id: day * 20 + k, title, body, at: time, ...(more && { more }) }); };
  for (let d = today; d < today + DAYS_AHEAD; d++) {
    const pray = times(d), due = groups.filter(g => !g.reads.includes(d)).map(g => ({ name: g.name, w: g.wirdOf(d) }));
    if (due.length) {
      const w = due[0].w, one = groups.length === 1;
      const text = one ? `${w.title}، ${w.sub}` : due.map(g => `${g.name}: ${g.w.title}`).join('، ');
      const more = one ? null : due.map(g => `${g.name}: ${g.w.title}، ${g.w.sub}`).join('\n');
      // نصيب كل صلاة بعدها بعشر دقايق، بدل التذكير الأساسي
      if (prefs.split) Object.entries(PRAYERS).forEach(([k, prayer], i) => {
        const mine = due.map(g => ({ name: g.name, p: parts(g.w)[i] })).filter(x => x.p.n), say = x => `${pagesText(x.p.n)}، ${span(x.p)}`;
        if (mine.length) add(d, 10 + i, pray[k] + AFTER_PRAYER * 6e4, `ورد بعد ${prayer}`, one ? say(mine[0]) : mine.map(x => `${x.name}: ${pagesText(x.p.n)}`).join('، '), one ? null : mine.map(x => `${x.name}: ${say(x)}`).join('\n'));
      });
      else if (prefs.t1) add(d, 1, at(d, prefs.t1), 'وردك مستنيك', `${text}. خد وردك وثبّت قلبك`, more);
      if (prefs.t2) add(d, 2, at(d, prefs.t2), 'لسه فيه وقت لوردك', `${text}. ولو صفحة واحدة، المهم المداومة`, more);
    }
    if (prefs.am && prefs.amT && !(d === today && azkar.m)) add(d, 6, at(d, prefs.amT), 'أذكار الصباح', 'ابدأ يومك بذكر الله');
    if (prefs.pm && prefs.pmT && !(d === today && azkar.e)) add(d, 7, at(d, prefs.pmT), 'أذكار المساء', 'اختم نهارك بذكر الله');
    if (weekday(d) === 4 && prefs.k1) add(d, 3, pray.maghrib + 15 * 6e4, 'ليلة الجمعة', 'سورة الكهف 12 صفحة، ممكن تبدأ فيها من دلوقتي');
    if (isFriday(d) && kahf[d] !== 15) {
      if (prefs.t3) add(d, 4, at(d, prefs.t3), 'سورة الكهف', 'جمعة مباركة، 12 صفحة بس وتخلّصها قبل المغرب');
      if (prefs.k2) add(d, 5, pray.maghrib - 90 * 6e4, 'سورة الكهف', 'فاضل ساعة ونص على المغرب، لحّق اللي فاضل منها');
    }
  }
  return out;
}
