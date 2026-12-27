# فيديوهات ختمة الصحبة

فيديو شرح التحميل والتثبيت (`Install`)، 1080×1920، معمول بـRemotion.

```
npm install
npm run dev                                       # معاينة وتعديل
npx remotion render Install out/install.mp4       # إخراج الفيديو
```

- الكلام في `src/lines.json`، والخطوات وأماكن اللمس في `src/scenes.ts`.
- لو غيّرت الكلام: `node scripts/voice.mjs <id>` بيولّد الصوت ويحدّث المدد في `src/durations.json`، وبعدها `node scripts/check-voice.mjs <id>` بيفرّغه عشان تتأكد. المفتاح `GEMINI_API_KEY` في `.env.video` في الفولدر الرئيسي، وهو خارج git.
- اللقطات في `public/shots` من محاكي أندرويد 17 بالعربي.
