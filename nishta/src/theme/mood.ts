// The five moods, drawn in the shape of each theme: the more it is filled, the better the day.
import { Colors, contrast } from './looks';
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
  // A tile that tips over
  Domino:
    'M-14.6 -16.1L1.3 -21.9A4 4 0 0 1 6.4 -19.500L17.5 11A4 4 0 0 1 15.100 16.1L-0.800 21.9A4 4 0 0 1 -5.900 19.5L-17 -11A4 4 0 0 1 -14.600 -16.1Z',
  // A bell
  Tune: 'M0 -21C10 -21 13 -13 14 -3C14.700 5 17 8 20 13C21 15 20 17 18 17H-18C-20 17 -21 15 -20 13C-17 8 -14.700 5 -14 -3C-13 -13 -10 -21 0 -21Z',
  // The stone at the top of an arch
  Bridge:
    'M-18.500 -19H18.500A3 3 0 0 1 21.400 -15.200L13.600 16.800A3 3 0 0 1 10.700 19H-10.700A3 3 0 0 1 -13.600 16.800L-21.400 -15.200A3 3 0 0 1 -18.500 -19Z',
  // One house
  Street: 'M-17 20V-3L0 -20L8 -12V-18H14V-6L17 -3V20Z',
  // The puller of a zip
  Zip: 'M-5 -22H5A3 3 0 0 1 8 -19.500L13 9A13 13 0 0 1 -13 9L-8 -19.500A3 3 0 0 1 -5 -22Z',
  // A bow
  Kite: 'M0 -5C6 -16 22 -19 22 -10V10C22 19 6 16 0 5C-6 16 -22 19 -22 10V-10C-22 -19 -6 -16 0 -5Z',
  // A planet with its ring
  Orbit: 'M-13.98 -0.75A14 14 0 0 1 10.23 -9.56A24 6.5 -20 0 1 13.98 0.75A14 14 0 0 1 -10.23 9.56A24 6.5 -20 0 1 -13.98 -0.75Z',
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
