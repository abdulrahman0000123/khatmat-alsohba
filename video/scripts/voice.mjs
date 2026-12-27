// يولّد التعليق الصوتي من src/lines.json. التشغيل من فولدر video: node scripts/voice.mjs [--trim] [id ...]
import { mkdir, readFile, writeFile } from 'node:fs/promises';

process.loadEnvFile('../.env.video');
const MODEL = 'gemini-3.8-flash-tts', VOICE = 'Charon';
const args = process.argv.slice(2), retrim = args.includes('--trim'), only = args.filter((a) => a !== '--trim');
const lines = JSON.parse(await readFile('src/lines.json', 'utf8'));
const times = JSON.parse(await readFile('src/durations.json', 'utf8').catch(() => '{}'));

const RATE = 24000;
// الموديل بينطق جملة التعليمات قبل النص، فبنقص لحد أطول سكتة بين الثانية 4 و8، ونشيل السكوت من الطرفين
function trim(file) {
  const at = file.indexOf('data');
  const pcm = file.subarray(at + 8, at + 8 + file.readUInt32LE(at + 4));
  const step = RATE / 100, loud = [];
  for (let i = 0; i + step <= pcm.length / 2; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += pcm.readInt16LE(k * 2) ** 2;
    loud.push(Math.sqrt(sum / step) > 350);
  }
  let best = [0, 0], from = -1;
  for (let i = 400; i < Math.min(800, loud.length); i++) {
    if (loud[i]) from = -1;
    else { if (from < 0) from = i; if (i - from > best[1] - best[0]) best = [from, i]; }
  }
  if (best[1] - best[0] < 25) throw new Error('مالقيتش السكتة بعد جملة التعليمات');
  const start = Math.max(0, best[1] - 5), end = Math.min(loud.length, loud.lastIndexOf(true) + 15);
  return { gap: best, pcm: pcm.subarray(start * step * 2, end * step * 2) };
}
function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
async function generate(body) {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    const audio = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    if (audio) return audio;
    // الخطة المجانية ليها حد في الدقيقة
    if (r.status !== 429 || i === 2) throw new Error(`${r.status} ${JSON.stringify(j.error ?? j)}`);
    await new Promise((ok) => setTimeout(ok, 62000));
  }
}

async function speak(text) {
  const audio = await generate({
    contents: [{ parts: [{ text: `اقرأ النص ده باللهجة المصرية القاهرية، بصوت ودود وهادي وواضح، وبسرعة كلام طبيعية:\n${text}` }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
  });
  return Buffer.from(audio.data, 'base64');
}

await mkdir('out/raw', { recursive: true });
for (const { id, text } of lines) {
  if (only.length && !only.includes(id)) continue;
  // out/raw فيه الأصل: --trim بيعيد القص من غير طلب جديد
  const file = retrim ? await readFile(`out/raw/${id}.wav`) : await speak(text);
  if (file.toString('latin1', 0, 4) !== 'RIFF') throw new Error(`${id}: صيغة غير متوقعة`);
  await writeFile(`out/raw/${id}.wav`, file);
  const { gap, pcm } = trim(file);
  await writeFile(`public/voice/${id}.wav`, wav(pcm));
  times[id] = Number((pcm.length / 2 / RATE).toFixed(3));
  await writeFile('src/durations.json', JSON.stringify(times, null, 2) + '\n');
  console.log(id, 'gap', gap.join('-'), times[id]);
}
