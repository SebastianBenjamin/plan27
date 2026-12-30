// The five moods, drawn in the shape of each theme: the more it is filled, the better the day.
import type { Colors } from './looks';
const poly = (n: number, r: number, turn = 0, inner?: number) => {
  const k = inner ? n * 2 : n;
  return `M${Array.from({ length: k }, (_, i) => {
    const a = (Math.PI * 2 * i) / k - Math.PI / 2 + turn,
      q = inner && i % 2 ? inner : r;
    return `${(q * Math.cos(a)).toFixed(1)} ${(q * Math.sin(a)).toFixed(1)}`;
  }).join('L')}Z`;
};
const round = (r: number) => `M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`,
  box = (w: number, h: number, r: number) =>
    `M${-w + r} ${-h}H${w - r}A${r} ${r} 0 0 1 ${w} ${-h + r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${-w + r}A${r} ${r} 0 0 1 ${-w} ${h - r}V${-h + r}A${r} ${r} 0 0 1 ${-w + r} ${-h}Z`;
const SHAPES: Record<string, string> = {
  Stack: box(19, 19, 9),
  Paper: box(17, 17, 0.1),
  Sunrise: round(19),
  Blocks: box(14, 19, 4),
  Track: box(21, 14, 14),
  Chalk: 'M-18 -13C-12 -19 9 -20 16 -15C21 -10 20 9 16 15C9 20 -12 19 -17 15C-21 8 -20 -8 -18 -13Z',
  Contour: 'M-20 -7C-19 -17 -7 -21 3 -18C12 -16 21 -11 21 -1C21 10 10 18 -2 18C-14 18 -21 5 -20 -7Z',
  Stars: poly(5, 22, 0, 10.5),
  Dial: round(19),
  Tiles: poly(4, 22),
  Ticket: 'M-20 -14H20V-6A6 6 0 0 0 20 6V14H-20V6A6 6 0 0 0 -20 -6Z',
  Pulse: 'M0 18C-14 8 -20 0 -20 -7A10 10 0 0 1 0 -11A10 10 0 0 1 20 -7C20 0 14 8 0 18Z',
  Fold: poly(6, 20, Math.PI / 6),
  Poster: poly(3, 23),
  Weave: poly(4, 25, 0, 13),
};
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16),
    f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// The strong colour of a few light themes is too pale for a small shape
export const strong = (c: Colors) => (Math.min(contrast(c.acc, c.card), contrast(c.acc, c.bg)) < 3 ? c.tint : c.acc);
const FULL = [0.24, 0.42, 0.6, 0.78, 1];
export function moodSvg(name: string, c: Colors, level: number, on = true): string {
  const d = SHAPES[name] ?? SHAPES.Stack,
    edge = on ? c.tint : c.mut,
    fill = on ? strong(c) : c.mut;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-25 -25 50 50"><path d="${d}" fill="none" stroke="${edge}" stroke-width="2.4" stroke-linejoin="round"/><path d="${d}" transform="scale(${FULL[level] * 0.84})" fill="${fill}"/></svg>`;
}
