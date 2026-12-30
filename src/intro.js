// بريلودر "مداومة على الذكر" بالكوفي المربّع: كل خط ماشي على شبكة، والمسافة بين الخطوط = سُمك الخط
import { version } from '../package.json';

// [أبيض 0 أو دهبي 1، نقط الخط] بترتيب الكتابة
const LINES = [
  // مداومة
  [0, [[-2, 2], [-2, 1], [-3, 1], [-3, 2]]], [0, [[-2, 2], [-4, 2]]],
  [0, [[-4, 2], [-4, 1], [-6, 1]]], [0, [[-4, 2], [-6, 2]]],
  [0, [[-8, 0], [-8, 2]]],
  [0, [[-9, 2], [-10, 2], [-10, 1], [-9, 1], [-9, 3], [-14, 3]]],
  [0, [[-11, 2], [-11, 1], [-12, 1], [-12, 2]]], [0, [[-11, 2], [-14, 2], [-14, 1], [-13, 1], [-13, 2]]],
  // على
  [1, [[-2, 4], [-5, 4], [-5, 5]]], [1, [[-2, 5], [-7, 5], [-7, 0]]],
  [1, [[-7, 5], [-11, 5], [-11, 4], [-14, 4], [-14, 6], [-2, 6]]],
  // الذكر
  [1, [[0, 0], [0, 10]]], [1, [[-1, 0], [-1, 10], [-3, 10]]],
  [1, [[-3, 10], [-3, 9], [-5, 9]]], [1, [[-3, 10], [-5, 10]]],
  [1, [[-14, 7], [-14, 8], [-6, 8], [-6, 10]]], [1, [[-6, 10], [-10, 10], [-10, 11], [-14, 11]]],
];
const DOTS = [[-13, 0, 7], [-14, 0, 7], [-4, 8, 13]]; // س، ص، بعد أنهي خط

const box = document.getElementById('intro'), svg = box.querySelector('svg'), slogan = box.querySelector('p'), copy = box.querySelector('small'), inner = box.firstElementChild;
svg.innerHTML = LINES.map(([c, p]) => `<polyline points="${p.join(' ')}" stroke="${c ? 'var(--gold)' : '#fdfefc'}"/>`).join('')
  + DOTS.map(([x, y]) => `<rect x="${x - .25}" y="${y - .25}" width=".5" height=".5" style="transform-origin:${x}px ${y}px"/>`).join('');

const span = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const out = x => 1 - (1 - x) ** 4, ease = n => x => x < .5 ? 2 ** (n - 1) * x ** n : 1 - (2 - 2 * x) ** n / 2;
const soft = ease(3), lift = ease(4);
const size = LINES.map(([, p]) => p.slice(1).reduce((s, [x, y], i) => s + Math.abs(x - p[i][0]) + Math.abs(y - p[i][1]), 0));
// كل خط ياخد وقت على قد طوله، ويبدأ قبل ما اللي قبله يخلص
let at = .15;
const when = size.map(l => { const d = .26 + l * .034, r = [at, at + d]; at += d * .36; return r; }), end = Math.max(...when.map(r => r[1]));
const lines = [...svg.querySelectorAll('polyline')], dots = [...svg.querySelectorAll('rect')], LIFT = end + 1.05, STOP = LIFT + .55;

function draw(t) {
  lines.forEach((e, i) => { const v = soft(span(t, ...when[i])); e.style.opacity = v ? 1 : 0; e.style.strokeDasharray = `${size[i] * v} 99`; });
  dots.forEach((e, i) => { const a = when[DOTS[i][2]][1] - .1; e.style.transform = `scale(${out(span(t, a, a + .3))})`; });
  const s = soft(span(t, end - .1, end + .5)) * 125;
  slogan.style.maskImage = `linear-gradient(to left,#000 ${s - 25}%,transparent ${s}%)`;
  copy.style.opacity = out(span(t, end + .2, end + .55));
  const x = lift(span(t, LIFT, STOP));
  box.style.clipPath = `inset(0 0 ${x * 100}% 0)`; inner.style.transform = `translateY(${-x * 24}%)`;
}

// كامل أول مرة بعد التثبيت أو التحديث، وبعد كده سريع: [ثانية حقيقية، ثانية في الحركة]
const seen = localStorage.getItem('intro') === version;
const PACE = seen ? [[0, 0], [.85, end], [1.1, end + .55], [1.2, LIFT], [1.55, STOP]] : [[0, 0], [STOP, STOP]];
const timeline = r => { const i = PACE.findIndex(p => p[0] > r); if (i < 0) return STOP; const [a, b] = [PACE[i - 1], PACE[i]]; return a[1] + (r - a[0]) / (b[0] - a[0]) * (b[1] - a[1]); };
localStorage.setItem('intro', version);

let clock = 0, last = 0, finish;
export const done = new Promise(r => { finish = r; });
export const playing = () => !box.hidden;
const close = () => { box.hidden = true; finish(); };
// لمسة أو زرار الرجوع أو فتح من تذكير: يتشال على طول
export function skip() { if (playing()) clock = Math.max(clock, PACE.at(-1)[0] - .35); }
box.onclick = skip;

if (matchMedia('(prefers-reduced-motion:reduce)').matches) { draw(LIFT); setTimeout(close, 900); }
else {
  draw(0);
  requestAnimationFrame(function frame(now) {
    // لو الموبايل اتزنق وقت التشغيل الحركة تكمّل من مكانها بدل ما تنط
    clock += Math.min(.05, last ? (now - last) / 1000 : 0); last = now;
    const t = timeline(clock);
    if (!playing()) return;
    draw(t);
    t < STOP ? requestAnimationFrame(frame) : close();
  });
}
