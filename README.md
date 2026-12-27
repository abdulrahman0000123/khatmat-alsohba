# ختمة الصحبة

تطبيق أندرويد لورد القرآن اليومي مع مجموعة أصحاب: تسجيل الورد، ختمات الجروب، سورة الكهف، رسايل واتساب جاهزة، وتذكيرات.

| الجزء | المكان |
|---|---|
| الواجهة (Vite من غير framework) | `src/`، `index.html` |
| حسابات الورد والمصحف | `src/wird.js` |
| التذكيرات المحلية ومغرب القاهرة | `src/reminders.js`، `src/native.js` |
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

مع كل تحديث زوّد `versionCode` في `android/app/build.gradle`.

## قواعد مهمة

- اليوم بيتغير الساعة 12 بالليل بتوقيت القاهرة للجروب كله.
- الالتزام = أيام القراءة من آخر 30 يوم (أو من يوم الانضمام)، والنهارده مش بيتحسب على حد لسه ماقرأش.
- التذكيرات بتتجدول 30 يوم قدام، وبتتجدد كل ما التطبيق يتفتح.
- التشجيع بيوصل خلال نص ساعة تقريبًا، لأنه من غير Firebase.
