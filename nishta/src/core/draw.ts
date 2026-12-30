// Drawings are kept as lines, not as pictures: they stay sharp, small, and follow the theme. All sizes are for a width of 1000.
import type { Colors } from '../theme/looks';
export type Ink = 'ink' | 'amber' | 'blue' | 'green' | 'red';
export type Shape = 'line' | 'arrow' | 'box' | 'circle';
export type Stroke = { k: 'free' | Shape; p: number[]; c: Ink; w: number; m?: boolean }; // p: x, y, x, y...; m: the marker
export const INKS: [Ink, string][] = [
  ['ink', 'Theme colour'],
  ['amber', 'Amber'],
  ['blue', 'Blue'],
  ['green', 'Green'],
  ['red', 'Red'],
];
const ON_LIGHT = { amber: '#b0660b', blue: '#2a7caa', green: '#3b8432', red: '#cb423a' },
  ON_DARK = { amber: '#f0a94a', blue: '#6bb8e0', green: '#7fcb74', red: '#ff8a80' };
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140;
};
// Readable on light and on dark paper: the ink of the theme says which one it is. On a photo it is white.
export const inkOf = (c: Ink, ink: string) => (c === 'ink' ? ink : (isLight(ink) ? ON_DARK : ON_LIGHT)[c]);
const f = (n: number) => String(Math.round(n * 10) / 10);
export function pathOf(s: Pick<Stroke, 'k' | 'p'>): string {
  const p = s.p,
    [ax, ay] = p,
    bx = p[p.length - 2],
    by = p[p.length - 1];
  switch (s.k) {
    case 'line':
      return `M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`;
    case 'arrow': {
      const t = Math.atan2(by - ay, bx - ax),
        far = Math.min(48, Math.max(18, Math.hypot(bx - ax, by - ay) * 0.35)),
        h = (d: number) => `M${f(bx)} ${f(by)}L${f(bx - far * Math.cos(t + d))} ${f(by - far * Math.sin(t + d))}`;
      return `M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}${h(0.5)}${h(-0.5)}`;
    }
    case 'box':
      return `M${f(ax)} ${f(ay)}H${f(bx)}V${f(by)}H${f(ax)}Z`;
    case 'circle': {
      const rx = Math.abs(bx - ax) / 2,
        ry = Math.abs(by - ay) / 2,
        x = Math.min(ax, bx),
        y = (ay + by) / 2;
      return `M${f(x)} ${f(y)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0`;
    }
  }
  if (p.length <= 2) return `M${f(ax)} ${f(ay)}L${f(ax + 0.1)} ${f(ay)}`;
  let d = `M${f(ax)} ${f(ay)}`;
  // Curves through the middle of every two points, so a quick line has no corners
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${f(p[i])} ${f(p[i + 1])} ${f((p[i] + p[i + 2]) / 2)} ${f((p[i + 1] + p[i + 3]) / 2)}`;
  return `${d}L${f(bx)} ${f(by)}`;
}
export const strokeSvg = (s: Stroke, ink: string) =>
  `<path d="${pathOf(s)}" fill="none" stroke="${inkOf(s.c, ink)}" stroke-width="${f(s.w)}" stroke-opacity="${s.m ? 0.6 : 1}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const drawingSvg = (l: Stroke[], h: number, ink: string, under = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${f(h)}">${under}${l.map(s => strokeSvg(s, ink)).join('')}</svg>`;
export function paperSvg(paper: string, h: number, line: string): string {
  const g = 66,
    n = Math.floor(h / g),
    row = (x: string) => `<path d="${x}" stroke="${line}" stroke-width="2.5" fill="none"/>`,
    across = Array.from({ length: n }, (_, i) => `M0 ${(i + 1) * g}H1000`).join(''),
    down = Array.from({ length: Math.floor(1000 / g) }, (_, i) => `M${(i + 1) * g} 0V${f(h)}`).join('');
  if (paper === 'lines') return row(across);
  if (paper === 'grid') return row(across + down);
  if (paper === 'dots')
    // Each row of dots is one dashed line with round ends
    return Array.from(
      { length: n },
      (_, i) =>
        `<path d="M${g / 2} ${(i + 0.5) * g}H1000" stroke="${line}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0.1 ${g - 0.1}"/>`,
    ).join('');
  return '';
}
// Is this line under the finger?
export function near(s: Stroke, x: number, y: number, reach = 28): boolean {
  const p = s.p,
    ax = p[0],
    ay = p[1],
    bx = p[p.length - 2],
    by = p[p.length - 1];
  let v = p;
  if (s.k === 'box') v = [ax, ay, bx, ay, bx, by, ax, by, ax, ay];
  if (s.k === 'circle')
    v = Array.from({ length: 33 }, (_, i) => [
      (ax + bx) / 2 + ((bx - ax) / 2) * Math.cos((i * Math.PI) / 16),
      (ay + by) / 2 + ((by - ay) / 2) * Math.sin((i * Math.PI) / 16),
    ]).flat();
  for (let i = 0; i < Math.max(2, v.length - 2); i += 2) {
    const ux = v[i],
      uy = v[i + 1],
      wx = v[i + 2] ?? ux,
      wy = v[i + 3] ?? uy,
      dx = wx - ux,
      dy = wy - uy,
      t = Math.max(0, Math.min(1, ((x - ux) * dx + (y - uy) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ux - t * dx, y - uy - t * dy) < reach + s.w / 2) return true;
  }
  return false;
}
// Points that add nothing are left out: a line of a minute stays small
export const addPoint = (p: number[], x: number, y: number) => {
  const n = p.length;
  if (n >= 2 && Math.hypot(x - p[n - 2], y - p[n - 1]) < 4) return p;
  return [...p, Math.round(x), Math.round(y)];
};
// How tall a drawing is on the page: down to its last line, not the whole sheet
export const heightOf = (l: Stroke[], most: number) => {
  let y = 0;
  for (const s of l) for (let i = 1; i < s.p.length; i += 2) y = Math.max(y, s.p[i] + s.w / 2);
  return Math.round(Math.min(most, Math.max(320, y + 50)));
};
export const tooSmall = (s: Stroke) => s.k !== 'free' && Math.hypot(s.p[s.p.length - 2] - s.p[0], s.p[s.p.length - 1] - s.p[1]) < 14;
export type Pal = Pick<Colors, 'ink' | 'card' | 'line'>;
