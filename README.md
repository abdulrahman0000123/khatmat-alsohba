# مداومة

**أدومها وإن قل**

تطبيق أندرويد لورد القرآن اليومي مع مجموعة أصحاب: تسجيل الورد، ختمات الجروب، سورة الكهف، رسايل واتساب جاهزة، وتذكيرات، مواقيت الصلاة، وأذكار الصباح والمساء. الواحد يقدر يدخل أكتر من جروب.

| الجزء | المكان |
|---|---|
| الواجهة (Vite من غير framework) | `src/`، `index.html` |
| حسابات الورد والمصحف | `src/wird.js`، `src/quran.js` |
| قارئ المصحف | `src/mushaf.js`، والصفحات في `public/mushaf/` |
| مواقيت الصلاة والتاريخ الهجري | `src/prayer.js` (مكتبة `adhan`) |
| شاشة البداية | `src/intro.js` (كاملة بعد كل تحديث، وسريعة بعد كده) |
| الأذكار | `src/azkar.js`، والنص في `src/azkar-data.json` |
| التحديث من جوه التطبيق | `src/update.js`، `UpdaterPlugin.java` |
| التذكيرات المحلية | `src/reminders.js`، `src/native.js` |
| التخزين والمزامنة من غير نت | `src/store.js` |
| الـAPI (Cloudflare Workers + D1) | `worker/` |
| مشترك بين الاتنين | `shared/` |
| أندرويد (Capacitor) | `android/`، والتشجيع في الخلفية في `CheerWorker.java` |

## تحميل التطبيق

[نزّل آخر نسخة لأندرويد](https://github.com/abdulrahman0000123/khatmat-alsohba/releases/latest/download/khatmat-alsohba.apk) (أندرويد 8 أو أحدث). اسمح بالتثبيت من مصدر غير معروف لما الموبايل يسألك.

## التشغيل محليًا

```
npm install
npm run api     # الـAPI على 8787
npm run dev     # الواجهة على 5173
npm test
```

## نشر السيرفر

السيرفر على `https://khatma-api.khatmat-alsohba.workers.dev`، والرابط في `.env`.

1. لو فيه migration جديد: `npx wrangler d1 migrations apply khatma --remote`
2. `npx wrangler deploy`

## بناء الـAPK

محتاج JDK 21 وAndroid SDK 37، و`JAVA_HOME` و`ANDROID_HOME` متظبطين.

1. مفتاح التوقيع في `android/release.jks` و`android/keystore.properties`، والاتنين خارج git.
   **احتفظ بنسخة منهم**: من غيرهم مش هينفع تبعت تحديث لنفس التطبيق.
2. `npm run sync`
3. `cd android` وبعدين `./gradlew assembleRelease`
4. الناتج في `android/app/build/outputs/apk/release/`

مع كل تحديث زوّد `versionCode` و`versionName` في `android/app/build.gradle`، و`version` في `package.json`.

## نشر تحديث

التطبيق بيسأل GitHub عن آخر Release أول ما يتفتح، ولو رقمه أحدث بيعرض التحديث (من نسخة 1.2). عشان يشتغل لازم:

- اسم الـtag يبقى `v` وبعدها نفس `versionName`، مثلًا `v1.3`.
- اسم الملف `khatmat-alsohba.apk`، ومتوقّع بنفس المفتاح.

## صفحات المصحف

من مصحف المدينة النبوية الرقمي (إصدار 1441هـ) لمجمع الملك فهد، [صفحة التحميل](https://qurancomplex.gov.sa/mushaf-printing). `scripts/mushaf.py` بيحوّل الملف الأصلي لصور السطور وأماكن الآيات، وبيقف لو أي بصمة أو عدد أو سطر مش مطابق:

```
python scripts/mushaf.py <mushaf.zip> <hafs-data.zip>     # محتاج PyMuPDF وPillow وnumpy
```

`npm test` بيراجع بصمة كل صفحة. ماتعدلش الصور ولا `src/mushaf-data.js` ولا `src/mushaf-regions.json` بإيدك.

## الأذكار

من [قاعدة بيانات أذكار الصباح والمساء](https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB) (رخصة MIT)، و`scripts/azkar.js` بيحوّلها ومكتوب فيه رقم النسخة وكل تعديل. الآيات بتتعرض من صور صفحات المصحف. ماتعدلش `src/azkar-data.json` بإيدك، `npm test` بيراجع بصمته.

## قواعد مهمة

- كل جروب عضوية ومفتاح لوحدهم عند السيرفر، والموبايل هو اللي بيجمعهم (`src/store.js`). "تمّ الورد" بيتسجل في الجروب المفتوح بس، وسورة الكهف في الكل.
- الورد بيتقسم على الخمس صلوات، والتذكير بعد كل صلاة بـ10 دقايق. ممكن يتقفل من تذكيراتي.
- اليوم بيتغير الساعة 12 بالليل بتوقيت القاهرة للجروب كله.
- الالتزام = أيام القراءة من آخر 30 يوم (أو من يوم الانضمام)، والنهارده مش بيتحسب على حد لسه ماقرأش.
- التذكيرات بتتجدول 30 يوم قدام، وبتتجدد كل ما التطبيق يتفتح.
- التطبيق كان اسمه "ختمة الصحبة" لحد 1.4. اسم الريبو والملف و`com.khatma.sohba` ماينفعش يتغيروا، عشان التحديثات والروابط القديمة تفضل شغالة.
- التشجيع بيوصل خلال نص ساعة تقريبًا، لأنه من غير Firebase.
