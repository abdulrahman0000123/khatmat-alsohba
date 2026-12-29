// 1.10 أحدث من 1.9
export function newer(a, b) {
  const [x, y] = [a, b].map(v => v.replace(/^v/, '').split('.').map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}
