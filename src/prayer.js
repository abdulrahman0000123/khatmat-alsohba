import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

export const PRAYERS = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
export const METHODS = {
  Egyptian: 'الهيئة المصرية للمساحة', UmmAlQura: 'أم القرى', MuslimWorldLeague: 'رابطة العالم الإسلامي', Karachi: 'جامعة كراتشي',
  Dubai: 'دبي', Kuwait: 'الكويت', Qatar: 'قطر', Turkey: 'تركيا', NorthAmerica: 'أمريكا الشمالية (ISNA)',
};
const EG = 'Egyptian', UQ = 'UmmAlQura';
// المدينة: خط العرض، خط الطول، وطريقة الحساب المعتمدة فيها
export const CITIES = {
  'القاهرة': [30.0444, 31.2357, EG], 'الجيزة': [30.0131, 31.2089, EG], 'الإسكندرية': [31.2001, 29.9187, EG], 'الإسماعيلية': [30.5965, 32.2715, EG],
  'أسوان': [24.0889, 32.8998, EG], 'أسيوط': [27.181, 31.1837, EG], 'الأقصر': [25.6872, 32.6396, EG], 'بنها': [30.466, 31.1858, EG], 'بني سويف': [29.0661, 31.0994, EG],
  'بورسعيد': [31.2653, 32.3019, EG], 'الخارجة': [25.439, 30.5586, EG], 'دمنهور': [31.0341, 30.4682, EG], 'دمياط': [31.4165, 31.8133, EG], 'الزقازيق': [30.5877, 31.502, EG],
  'سوهاج': [26.5569, 31.6948, EG], 'السويس': [29.9668, 32.5498, EG], 'شبين الكوم': [30.5503, 31.0106, EG], 'شرم الشيخ': [27.9158, 34.33, EG], 'طنطا': [30.7865, 31.0004, EG],
  'العريش': [31.1316, 33.7984, EG], 'الغردقة': [27.2579, 33.8116, EG], 'الفيوم': [29.3084, 30.8428, EG], 'قنا': [26.1642, 32.7267, EG], 'كفر الشيخ': [31.1107, 30.9388, EG],
  'مرسى مطروح': [31.3543, 27.2373, EG], 'المنصورة': [31.0409, 31.3785, EG], 'المنيا': [28.1099, 30.7503, EG],
  'مكة': [21.3891, 39.8579, UQ], 'المدينة المنورة': [24.5247, 39.5692, UQ], 'جدة': [21.4858, 39.1925, UQ], 'الرياض': [24.7136, 46.6753, UQ], 'الدمام': [26.4207, 50.0888, UQ],
  'أبوظبي': [24.4539, 54.3773, 'Dubai'], 'دبي': [25.2048, 55.2708, 'Dubai'], 'الكويت': [29.3759, 47.9774, 'Kuwait'], 'الدوحة': [25.2854, 51.531, 'Qatar'],
  'الخرطوم': [15.5007, 32.5599, EG], 'غزة': [31.5017, 34.4668, EG], 'إسطنبول': [41.0082, 28.9784, 'Turkey'],
};

// مواقيت يوم (رقمه من 1970) بالملي ثانية. adj دقايق زيادة أو نقص لكل صلاة
export function times(day, { city = 'القاهرة', method = 'auto', hanafi = false, adj = {} } = {}) {
  const [lat, lon, own] = CITIES[city] ?? CITIES['القاهرة'], params = CalculationMethod[method in METHODS ? method : own]();
  if (hanafi) params.madhab = Madhab.Hanafi;
  const d = new Date(day * 864e5), t = new PrayerTimes(new Coordinates(lat, lon), new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), params);
  return { sunrise: t.sunrise.getTime(), ...Object.fromEntries(Object.keys(PRAYERS).map(k => [k, t[k].getTime() + (adj[k] ?? 0) * 6e4])) };
}

// تقويم أم القرى، وفرق يوم للي بلده بتبدأ الشهر بالرؤية
const HIJRI = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
export const hijri = (day, shift = 0) => HIJRI.formatToParts(new Date((day + shift) * 864e5)).filter(p => ['day', 'month', 'year'].includes(p.type)).map(p => p.value).join(' ');
