# فيديوهات ختمة الصحبة

معمولة بـRemotion، 1080×1920:

| الفيديو | المحتوى |
|---|---|
| `Intro` | تعريف بالتطبيق |
| `Install` | تحميل الـAPK وتثبيته |
| `Warning` | معنى رسالة "تطبيقات غير معروفة" |

```
npm install
npm run dev                                   # معاينة وتعديل
npx remotion render Intro out/intro.mp4       # إخراج فيديو
```

- الكلام في `src/lines.json`، والمشاهد وأماكن اللمس في `src/scenes.ts` و`src/Video.tsx`.
- الصوت من Gemini، والمفتاح `GEMINI_API_KEY` في `.env.video` في الفولدر الرئيسي (خارج git). الحصة المجانية 10 طلبات في اليوم لكل موديل:
  - `node scripts/voice-batch.mjs <اسم> <id> <id> ...` بيولّد كذا جملة في طلب واحد ويقسّمها.
  - `node scripts/voice.mjs <id>` طلب لكل جملة، وده اللي اتعمل بيه صوت `Install`.
  - `node scripts/check-voice.mjs <id>` بيفرّغ الصوت عشان تتأكد من النطق.
- اللقطات في `public/shots` من التطبيق متثبّت على محاكي أندرويد 17، بأسماء وبيانات تجريبية.
