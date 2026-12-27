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
  panTo?: number;
};

export const STEPS: Step[] = [
  {
    id: "download",
    title: "دوس «التنزيل على أيّ حال»",
    note: "بعد ما تتأكد من اسم الملف",
    noteAt: 4.2,
    shot: "harmful",
    mark: { x: 322, y: 1096, w: 402, h: 72, at: 4.2 },
    tap: { x: 227, y: 1426, at: 6.3 },
  },
  { id: "open", title: "دوس «فتح»", shot: "downloaded", tap: { x: 154, y: 320, at: 1.3 } },
  { id: "blocked", title: "دوس «الإعدادات»", shot: "blocked", tap: { x: 272, y: 1478, at: 3.4 } },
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
  { id: "app", title: "اكتب اسمك وكود الجروب", shot: "app", panTo: 400 },
  {
    id: "off",
    title: "اقفل السماح تاني",
    note: "ابحث في الإعدادات عن «تطبيقات غير معروفة»",
    shot: "switch-on",
    tap: { x: 160, y: 806, at: 3.4 },
    next: "switch-off",
  },
];
