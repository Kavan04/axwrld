// Camera motion for the globe: curves that start and end at rest, so nothing jolts.

export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
// Smootherstep: starts and stops with zero speed and zero acceleration, so nothing jolts.
export const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const during = (t, from, to) => smoother(clamp01((t - from) / (to - from)));

// How far round the spin has turned at time t (0 to 1). Its speed builds gently over the first
// fifth, then glides down to a standstill, like a globe given a push and left to slow.
const SPIN_STEPS = 240;
const SPIN_TABLE = (() => {
  const table = [0];
  let sum = 0;
  for (let i = 1; i <= SPIN_STEPS; i += 1) {
    const t = (i - 0.5) / SPIN_STEPS;
    sum += during(t, 0, 0.2) * (1 - t) ** 2;
    table.push(sum);
  }
  return table.map((value) => value / sum);
})();
export const spinEase = (t) => {
  const x = clamp01(t) * SPIN_STEPS;
  const i = Math.min(SPIN_STEPS - 1, Math.floor(x));
  return mix(SPIN_TABLE[i], SPIN_TABLE[i + 1], x - i);
};
