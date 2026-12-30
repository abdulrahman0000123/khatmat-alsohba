// يولّد مجموعة جمل في طلب واحد ويقسّمها عند السكتات، عشان الحصة المجانية (10 طلبات في اليوم للموديل)
// node scripts/voice-batch.mjs [--split] <اسم> <id> <id> ...      --split بيعيد التقسيم من غير طلب جديد
import { mkdir, readFile, writeFile } from 'node:fs/promises';

process.loadEnvFile('../.env.video');
const MODEL = process.env.TTS_MODEL ?? 'gemini-3.8-flash-lite-tts', VOICE = process.env.TTS_VOICE ?? 'Charon', TONE = process.env.TTS_TONE ?? '', RATE = 24000, STEP = RATE / 100;
const args = process.argv.slice(2), split = args.includes('--split');
const [name, ...ids] = args.filter((a) => a !== '--split');
const lines = Object.fromEntries(JSON.parse(await readFile('src/lines.json', 'utf8')).map((l) => [l.id, l.text]));
await mkdir('out/raw', { recursive: true });
const raw = `out/raw/batch-${name}.wav`;

if (!split) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      contents: [{ parts: [{ text: ids.map((id) => TONE + lines[id]).join('\n\n[long pause]\n\n') }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
    }),
  });
  const j = await r.json();
  const audio = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!audio) throw new Error(`${r.status} ${JSON.stringify(j.error ?? j).slice(0, 600)}`);
  await writeFile(raw, Buffer.from(audio.data, 'base64'));
}

const file = await readFile(raw), at = file.indexOf('data');
const pcm = file.subarray(at + 8, at + 8 + file.readUInt32LE(at + 4));
const loud = [];
for (let i = 0; i + STEP <= pcm.length / 2; i += STEP) {
  let sum = 0;
  for (let k = i; k < i + STEP; k++) sum += pcm.readInt16LE(k * 2) ** 2;
  loud.push(Math.sqrt(sum / STEP) > 350);
}
const first = loud.indexOf(true), last = loud.lastIndexOf(true), gaps = [];
for (let i = first, from = -1; i <= last; i++) {
  if (!loud[i]) { if (from < 0) from = i; } else if (from >= 0) { gaps.push([from, i]); from = -1; }
}
console.log('gaps (cs):', gaps.map((g) => g[1] - g[0]).sort((a, b) => b - a).slice(0, ids.length + 3).join(' '), 'total s', loud.length / 100);
// السكتة الطويلة ممكن تكون جوه الجملة، فبنختار السكتات اللي بتدّي كل جملة مدة تناسب طولها
const size = (id) => lines[id].replace(/[\u064b-\u0652\s]/g, '').length + 6;
const pace = (last - first - gaps.map((g) => g[1] - g[0]).sort((a, b) => b - a).slice(0, ids.length - 1).reduce((a, b) => a + b, 0)) / ids.reduce((sum, id) => sum + size(id), 0);
let best = [{ cost: 0, end: first, used: [] }];
for (const [n, id] of ids.entries()) {
  const ends = n === ids.length - 1 ? [[last, last]] : gaps;
  best = ends.flatMap((g) => {
    const options = best.filter((b) => b.end < g[0]).map((b) => ({
      cost: b.cost + Math.abs(Math.log((g[0] - b.end) / (size(id) * pace))) * 100 - (g[1] - g[0]), end: g[1], used: [...b.used, g],
    }));
    return options.length ? [options.reduce((a, b) => (b.cost < a.cost ? b : a))] : [];
  });
}
const used = best[0].used.slice(0, -1);
const times = JSON.parse(await readFile('src/durations.json', 'utf8'));
for (const [n, id] of ids.entries()) {
  const from = Math.max(0, (n ? used[n - 1][1] : first) - 5), to = Math.min(loud.length, (used[n]?.[0] ?? last) + 15);
  const part = pcm.subarray(from * STEP * 2, to * STEP * 2), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + part.length, 4); head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(part.length, 40);
  await writeFile(`public/voice/${id}.wav`, Buffer.concat([head, part]));
  times[id] = Number((part.length / 2 / RATE).toFixed(3));
  console.log(id, times[id]);
}
await writeFile('src/durations.json', JSON.stringify(times, null, 2) + '\n');
