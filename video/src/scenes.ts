import durations from "./durations.json";

export type Id = keyof typeof durations;
type Point = { x: number; y: number };

// الإحداثيات ببكسل اللقطة الأصلية (1080×2280)، والأوقات بالثواني من بداية الكلام
export type Step = {
  id: Id;
  title: string;
  note?: string;
  noteAt?: number;
  shot: string;
  tap?: Point & { at: number };
  next?: string;
  mark?: Point & { w: number; h: number; at: number };
  offset?: number; // بداية الجزء الظاهر من اللقطة
};

export const INSTALL: Step[] = [
  {
    id: "download",
    title: "دوس «التنزيل على أيّ حال»",
    note: "بعد ما تتأكد من اسم الملف",
    noteAt: 4.2,
    shot: "harmful",
    mark: { x: 322, y: 1096, w: 402, h: 72, at: 4.2 },
    tap: { x: 227, y: 1426, at: 6.3 },
  },
  {
    id: "open",
    title: "دوس «فتح»",
    shot: "downloaded",
    tap: { x: 154, y: 320, at: 1.3 },
  },
  {
    id: "blocked",
    title: "دوس «الإعدادات»",
    shot: "blocked",
    tap: { x: 272, y: 1478, at: 3.4 },
  },
  {
    id: "allow",
    title: "شغّل السماح للمصدر ده",
    shot: "switch-off",
    tap: { x: 160, y: 806, at: 1.6 },
    next: "switch-on",
  },
  {
    id: "install",
    title: "دوس «تثبيت»",
    note: "لو مارجعتش لوحدها، ارجع خطوة",
    shot: "install",
    tap: { x: 272, y: 1348, at: 2.3 },
  },
  {
    id: "scan",
    title: "دوس «فحص التطبيق»",
    note: "لو الرسالة دي ظهرتلك",
    shot: "scan-ask",
    tap: { x: 540, y: 1547, at: 2.4 },
    next: "scanning",
  },
  {
    id: "safe",
    title: "طلع آمن؟ دوس «تثبيت»",
    note: "لو قال إنه ضار، ماتثبّتوش",
    noteAt: 3.1,
    shot: "safe",
    tap: { x: 540, y: 1526, at: 2.1 },
    next: "done",
  },
  {
    id: "app",
    title: "افتحه واكتب كود الجروب",
    note: "هتلاقيه وسط تطبيقات الموبايل",
    shot: "drawer",
    tap: { x: 667, y: 1410, at: 1.5 },
    next: "app",
  },
  {
    id: "off",
    title: "اقفل السماح تاني",
    note: "ابحث في الإعدادات عن «تطبيقات غير معروفة»",
    shot: "switch-on",
    tap: { x: 160, y: 806, at: 3.4 },
    next: "switch-off",
  },
];

export const INTRO: Step[] = [
  {
    id: "in-apk",
    title: "تطبيق أندرويد (APK)",
    shot: "drawer",
    tap: { x: 667, y: 1410, at: 2 },
    next: "today",
  },
  {
    id: "in-today",
    title: "وردك جاهز كل يوم",
    shot: "today",
    tap: { x: 540, y: 1392, at: 3.7 },
    next: "today-done",
  },
  { id: "in-group", title: "تابع الختمة مع الجروب", shot: "group" },
  {
    id: "in-kahf",
    title: "سورة الكهف كل جمعة",
    shot: "kahf-before",
    tap: { x: 770, y: 726, at: 3 },
    next: "kahf-after",
  },
  {
    id: "in-remind",
    title: "تذكير في ميعادك",
    shot: "reminder",
    mark: { x: 40, y: 566, w: 1000, h: 316, at: 0.7 },
  },
  {
    id: "in-send",
    title: "رسالة جاهزة لواتساب",
    shot: "message",
    offset: 530,
    tap: { x: 540, y: 1831, at: 2.1 },
  },
];

// الخطوات دي بتتعرض على دفعتين، بينهم مشهد معنى الرسالة
export const WARNING_BEFORE: Step[] = [
  {
    id: "w-why",
    title: "ليه الرسالة بتظهر؟",
    note: "أي ملف APK من بره المتجر محتاج إذنك",
    noteAt: 3,
    shot: "blocked",
  },
];
export const WARNING_AFTER: Step[] = [
  {
    id: "w-check",
    title: "اتأكد من الملف الأول",
    note: "من اللينك الرسمي، وبالاسم ده",
    noteAt: 2,
    shot: "harmful",
    mark: { x: 322, y: 1096, w: 402, h: 72, at: 3.8 },
  },
  {
    id: "w-allow",
    title: "شغّل السماح للمصدر ده",
    shot: "blocked",
    tap: { x: 272, y: 1478, at: 1.2 },
    next: "switch-on",
  },
  {
    id: "w-scan",
    title: "سيب Google يفحصه",
    note: "لو قال إنه ضار، ماتثبّتوش",
    noteAt: 4,
    shot: "scan-ask",
    tap: { x: 540, y: 1547, at: 1.4 },
    next: "safe",
  },
  {
    id: "w-off",
    title: "اقفل السماح تاني",
    shot: "switch-on",
    tap: { x: 160, y: 806, at: 1.4 },
    next: "switch-off",
  },
];
