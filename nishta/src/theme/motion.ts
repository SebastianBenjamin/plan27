// How each look moves. "from" is where a part of a page starts; it always ends in its own place.
export type Move = {
  // Where a part starts: moved by x and y, turned by degrees, at a size. alt: every second part comes from the other side.
  from: { x?: number; y?: number; turn?: number; size?: number; tip?: number; alt?: boolean };
  fade: boolean;
  ms: number;
  gap: number; // between one part and the next
  ease: 'soft' | 'spring' | 'bounce' | 'sharp';
  press: number; // the size of a button while it is held
  tick: number; // how long the picture takes for one more must-do
  screen: 'fade' | 'fade_from_bottom' | 'slide_from_right' | 'slide_from_bottom' | 'slide_from_left';
  bit: 'dot' | 'square' | 'star' | 'line'; // what flies out when the day is complete
};
export const MOVES: Record<string, Move> = {
  // Cards are dealt onto the table
  Stack: {
    from: { y: 46, size: 0.94 },
    fade: true,
    ms: 420,
    gap: 55,
    ease: 'spring',
    press: 0.96,
    tick: 700,
    screen: 'fade_from_bottom',
    bit: 'square',
  },
  // Quiet like a printed page: words only fade in
  Paper: { from: { y: 6 }, fade: true, ms: 380, gap: 60, ease: 'soft', press: 0.985, tick: 480, screen: 'fade', bit: 'line' },
  // Rises slowly
  Sunrise: { from: { y: 34 }, fade: true, ms: 620, gap: 70, ease: 'soft', press: 0.97, tick: 1100, screen: 'fade_from_bottom', bit: 'dot' },
  // Falls into place
  Blocks: { from: { y: -34 }, fade: true, ms: 460, gap: 45, ease: 'bounce', press: 0.95, tick: 560, screen: 'fade', bit: 'square' },
  // Runs in from the side
  Track: { from: { x: 90 }, fade: true, ms: 300, gap: 34, ease: 'sharp', press: 0.97, tick: 900, screen: 'slide_from_right', bit: 'line' },
  // A hand putting things on a board
  Chalk: { from: { x: -10, turn: -2.5 }, fade: true, ms: 420, gap: 75, ease: 'soft', press: 0.97, tick: 620, screen: 'fade', bit: 'line' },
  // Comes closer, like zooming into a map
  Contour: { from: { size: 0.88 }, fade: true, ms: 480, gap: 50, ease: 'soft', press: 0.97, tick: 800, screen: 'fade', bit: 'dot' },
  // Settles from far away
  Stars: { from: { size: 1.1 }, fade: true, ms: 640, gap: 80, ease: 'soft', press: 0.96, tick: 900, screen: 'fade', bit: 'star' },
  // Swings like a needle
  Dial: { from: { turn: 5, y: 14 }, fade: true, ms: 560, gap: 45, ease: 'spring', press: 0.96, tick: 950, screen: 'fade', bit: 'line' },
  // Tiles are set one by one
  Tiles: { from: { size: 0.72 }, fade: true, ms: 400, gap: 50, ease: 'spring', press: 0.94, tick: 520, screen: 'fade', bit: 'square' },
  // A ticket pulled out of a machine
  Ticket: { from: { x: -70 }, fade: true, ms: 420, gap: 50, ease: 'spring', press: 0.96, tick: 420, screen: 'slide_from_left', bit: 'dot' },
  // One beat
  Pulse: { from: { size: 0.95 }, fade: true, ms: 380, gap: 45, ease: 'spring', press: 0.95, tick: 1000, screen: 'fade', bit: 'dot' },
  // Unfolds
  Fold: { from: { tip: 70, y: -10 }, fade: true, ms: 520, gap: 65, ease: 'soft', press: 0.97, tick: 700, screen: 'fade', bit: 'square' },
  // Hard and quick
  Poster: {
    from: { y: 60 },
    fade: true,
    ms: 240,
    gap: 30,
    ease: 'sharp',
    press: 0.98,
    tick: 380,
    screen: 'slide_from_bottom',
    bit: 'square',
  },
  // Threads from both sides
  Weave: { from: { x: 60, alt: true }, fade: true, ms: 480, gap: 50, ease: 'soft', press: 0.97, tick: 750, screen: 'fade', bit: 'line' },
};
export const moveOf = (name: string) => MOVES[name] ?? MOVES.Stack;
