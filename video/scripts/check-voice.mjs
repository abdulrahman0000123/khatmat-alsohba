// يفرّغ كل ملف صوت ويطبع النص اللي اتقال فعلًا، للمقارنة مع src/lines.json
import { readFile, readdir } from 'node:fs/promises';

process.loadEnvFile('../.env.video');
const MODEL = process.env.CHECK_MODEL ?? 'gemini-3.5-flash-lite', only = process.argv.slice(2);
for (const f of (await readdir('public/voice')).filter((f) => !only.length || only.includes(f.replace('.wav', '')))) {
  const data = (await readFile(`public/voice/${f}`)).toString('base64');
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data } }, { text: 'فرّغ الكلام المسموع حرفيًا زي ما اتقال، مع وقت بداية ونهاية كل جملة بالثواني. من غير أي إضافة.' }] }] }),
  });
  const j = await r.json();
  console.log(`== ${f}\n${j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? JSON.stringify(j.error)}`);
}
