// أذكار الصباح والمساء من https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB (MIT)
// نسخة 39d422fb3e3a6608b47a8f4e1040543220bfd215. التشغيل: node scripts/azkar.js <ar.json>
// النص بيتنقل زي ما هو. التعديلات كلها هنا، ومفيش نص بيتكتب بالإيد
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const raw = fs.readFileSync(process.argv[2]);
if (createHash('sha256').update(raw).digest('hex') !== '9e0dd6a10d26ddc0e2b36b94098c287644996c7f81b707f8ad24f1ce40b8c821') throw new Error('الملف مش النسخة اللي اتراجعت');

// الآيات بتتعرض من صور المصحف: [سورة، من، إلى]
const AYAT = { 2: [2, 255, 255], 3: [2, 285, 286], 4: [112, 1, 4], 5: [113, 1, 5], 6: [114, 1, 6] };
// رقم 1 مقدمة مش ذكر. ورقم 24 تشكيله في المصدر غلط (العالمَين)، وأصله في حصن المسلم من غير تشكيل، فبيتشال منه
const SKIP = 1, BARE = 24;
const list = JSON.parse(raw).filter(x => x.order !== SKIP).map(x => {
  const quran = AYAT[x.order], text = quran ? x.content.split('﴿')[0].trim() : x.content.trim();
  return {
    id: x.order,
    when: ['me', 'm', 'e'][x.type],
    count: x.count,
    ...(quran ? { quran, ...(x.content.includes('﴿') && { text }) } : { text: x.order === BARE ? text.replace(/[\u064B-\u0652]/g, '') : text }),
    ...(x.count_description.includes('الكَسَلِ') && { note: x.count_description }),
    source: x.source.replace(/^[،\s]+/, '').replace(/\s+/g, ' ').trim(),
  };
});
fs.writeFileSync(new URL('../src/azkar-data.json', import.meta.url), JSON.stringify(list, null, 1) + '\n');
console.log(list.length, 'ذكر');
