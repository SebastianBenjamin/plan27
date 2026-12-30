// The progress picture of each look, as SVG text. The app and the Android widgets draw the same one.
import type { Colors } from './looks';
// Colours are written as #rrggbb, so the first figure tells dark from light
const isDark = (c: Colors) => c.bg < '#8';
const f = (n: number) => Number(n.toFixed(1)),
  f2 = (n: number) => Number(n.toFixed(2));
// n of the parts (as many as there are must-dos) are done. While it moves, n has a fraction: 2.4 is the third one, 40% there.
export function hero(name: string, c: Colors, w: number, h: number, n: number, of: number): string {
  const N = Math.max(1, of),
    whole = Math.floor(n + 1e-6),
    q0 = Math.max(0, n - whole),
    on = (i: number) => i < whole,
    // How far part i has come, if it is the one that moves now
    part = (i: number) => (i === whole && q0 > 0.001 ? q0 : 0),
    dash = (len: number, q: number) => `stroke-dasharray="${f(len * q)} ${f(len * 2 + 9)}"`,
    P = (d: string, a: string) => `<path d="${d}" ${a}/>`,
    line = (col: string, sw: number, x = '') =>
      `fill="none" stroke="${col}" stroke-width="${f(sw)}" stroke-linecap="round" stroke-linejoin="round" ${x}`,
    C = (x: number, y: number, r: number, a: string) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" ${a}/>`,
    B = (x: number, y: number, bw: number, bh: number, a: string) =>
      `<rect x="${f(x)}" y="${f(y)}" width="${f(bw)}" height="${f(bh)}" ${a}/>`,
    each = (g: (i: number) => string) => Array.from({ length: N }, (_, i) => g(i)).join('');
  let o = '';
  switch (name) {
    case 'Stack': {
      const sw = Math.min(14, Math.min(w, h) * 0.12),
        r = Math.min(w, h) / 2 - sw / 2 - 1,
        L = 2 * Math.PI * r;
      o = C(w / 2, h / 2, r, line(c.line, sw));
      if (n > 0.001) o += n >= N ? C(w / 2, h / 2, r, line(c.acc, sw)) : P(arc(w / 2, h / 2, r, -90, -90 + (360 * n) / N), line(c.acc, sw));
      void L;
      break;
    }
    case 'Paper': {
      const g = (h - 4) / N,
        k = Math.min(1, g / 22);
      o = each(i => {
        const y = 2 + g * i + g / 2;
        return (
          P(`M0 ${f(y + g / 2)}H${w}`, line(c.line, 1)) +
          (on(i)
            ? P(`M4 ${f(y)}l${f(5 * k)} ${f(6 * k)} ${f(12 * k)} ${f(-14 * k)}`, line(c.acc, 3 * k)) +
              P(`M${f(16 + 18 * k)} ${f(y)}H${f(w * (0.8 - 0.05 * (i % 3)))}`, line(c.mut, 2))
            : B(4, y - 7 * k, 14 * k, 14 * k, `fill="none" stroke="${c.ink}" stroke-width="1.5"`) +
              P(`M${f(16 + 18 * k)} ${f(y)}H${f(w * (0.92 - 0.08 * (i % 4)))}`, line(c.ink, 4 * k)) +
              (part(i)
                ? P(`M4 ${f(y)}l${f(5 * k)} ${f(6 * k)} ${f(12 * k)} ${f(-14 * k)}`, line(c.acc, 3 * k, dash(27 * k, part(i))))
                : ''))
        );
      });
      break;
    }
    case 'Sunrise': {
      const cx = w / 2,
        cy = h * 0.86,
        R = Math.max(Math.min(9, w * 0.08), h * 0.13),
        r = Math.min(w * 0.42, h * 0.68, w / 2 - R * 1.5),
        at = (k: number): [number, number] => [cx + r * Math.cos(Math.PI * (1 - k)), cy - r * Math.sin(Math.PI * (1 - k))],
        [x, y] = at(n / N);
      o = P(`M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(cy)}`, line(c.line, 4, 'stroke-dasharray="2 9"'));
      if (n > 0.001) o += P(`M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y)}`, line(c.two, 5));
      o += each(i => C(...at((i + 1) / N), 4.5, `fill="${on(i) ? c.two : c.mut}"`));
      o += C(x, y, R * 1.5, `fill="${c.two}" fill-opacity="0.25"`) + C(x, y, R, `fill="${c.two}"`);
      o += P(
        `M0 ${f(cy)}C${f(w * 0.2)} ${f(cy - h * 0.09)} ${f(w * 0.33)} ${f(cy + h * 0.03)} ${f(w * 0.52)} ${f(cy - h * 0.02)}S${f(w * 0.82)} ${f(cy - h * 0.12)} ${w} ${f(cy - h * 0.02)}V${h}H0Z`,
        `fill="${c.acc}"`,
      );
      break;
    }
    case 'Blocks': {
      const g = Math.min(8, w * 0.05),
        b = Math.min((w - g * (N - 1)) / N, h),
        H = Math.min(h - 2, b * 1.5),
        x0 = (w - N * b - (N - 1) * g) / 2;
      o = each(
        i =>
          B(
            x0 + i * (b + g) + 1,
            (h - H) / 2,
            b - 2,
            H,
            `rx="4" fill="${on(i) ? c.acc : c.bg}" stroke="${on(i) ? c.acc : c.mut}" stroke-width="2"`,
          ) + (part(i) ? B(x0 + i * (b + g) + 1, (h - H) / 2 - (1 - part(i)) * (h + H) * 0.6, b - 2, H, `rx="4" fill="${c.acc}"`) : ''),
      );
      break;
    }
    case 'Track': {
      const s = Math.max(1, Math.min(12, h * 0.075, (h * 0.42) / N - 3));
      o = each(i => {
        const q = s / 2 + i * (s + 3),
          lane = (col: string, x = '') =>
            B(q, q, w - 2 * q, h - 2 * q, `rx="${f((h - 2 * q) / 2)}" fill="none" stroke="${col}" stroke-width="${f(s)}"${x}`),
          round = 2 * Math.max(0, w - h) + Math.PI * (Math.min(w, h) - 2 * q);
        return lane(on(i) ? c.acc : c.line) + (part(i) ? lane(c.acc, ' ' + dash(round, part(i))) : '');
      });
      o += P(`M${w / 2} 0V${f(N * (s + 3))}`, line(c.bg, 3));
      break;
    }
    case 'Chalk': {
      const g = Math.min(w, h * 1.7),
        x0 = (w - g) / 2,
        sw = Math.max(4, h * 0.06),
        up = N > 4 ? 4 : N,
        look = (i: number) => line(on(i) ? c.acc : c.line, sw, on(i) ? '' : `stroke-dasharray="1 ${f(sw * 1.7)}"`);
      for (let i = 0; i < up; i++) {
        const x = x0 + g * (up === 1 ? 0.5 : 0.2 + (0.6 * i) / (up - 1));
        const d = `M${f(x)} ${f(h * 0.14)}C${f(x + 4)} ${f(h * 0.4)} ${f(x - 4)} ${f(h * 0.6)} ${f(x + 1)} ${f(h * 0.86)}`;
        o += P(d, look(i)) + (part(i) ? P(d, line(c.acc, sw, dash(h * 0.73, part(i)))) : '');
      }
      if (N > 4) {
        const d = `M${f(x0 + g * 0.04)} ${f(h * 0.72)}L${f(x0 + g * 0.96)} ${f(h * 0.28)}`;
        o += P(d, look(4)) + (part(4) ? P(d, line(c.acc, sw, dash(Math.hypot(g * 0.92, h * 0.44), part(4)))) : '');
      }
      break;
    }
    case 'Contour':
      // The outer ring is the first one done.
      o = each(i => {
        const k = 1 - (0.95 / N) * i,
          pts = Array.from({ length: 40 }, (_, j) => {
            const t = (2 * Math.PI * j) / 40,
              q = k * (1 + 0.13 * Math.sin(2 * t + 0.6) + 0.08 * Math.sin(3 * t + 1.9));
            return [w * (0.5 + 0.015 * i) + w * 0.4 * q * Math.cos(t), h * (0.5 - 0.015 * i) + h * 0.4 * q * Math.sin(t)];
          });
        // Curves through the middle of every two points, so the line has no corners
        const mid = (j: number) => [0, 1].map(m => f((pts[j % 40][m] + pts[(j + 1) % 40][m]) / 2)).join(' '),
          d = `M${mid(0)}${pts.map((_, j) => `Q${pts[(j + 1) % 40].map(f).join(' ')} ${mid(j + 1)}`).join('')}Z`,
          col = i % 2 ? c.acc : c.two;
        return (
          P(d, `fill="${on(i) ? col : c.bg}" stroke="${on(i) || part(i) ? c.acc : c.mut}" stroke-width="2" stroke-linejoin="round"`) +
          (part(i) ? P(d, `fill="${col}" fill-opacity="${f2(part(i))}"`) : '')
        );
      });
      break;
    case 'Stars': {
      const all = [
          [0.12, 0.72],
          [0.31, 0.3],
          [0.53, 0.56],
          [0.7, 0.2],
          [0.9, 0.5],
        ],
        p = N >= 5 ? all : N === 1 ? [[0.5, 0.5]] : Array.from({ length: N }, (_, i) => [0.12 + (0.76 * i) / (N - 1), all[i][1]]);
      for (let i = 0; i < p.length - 1; i++)
        o +=
          P(
            `M${f(p[i][0] * w)} ${f(p[i][1] * h)}L${f(p[i + 1][0] * w)} ${f(p[i + 1][1] * h)}`,
            on(i + 1) ? line(c.two, 2.5) : line(c.line, 2.5, 'stroke-dasharray="3 7"'),
          ) +
          (part(i + 1)
            ? P(
                `M${f(p[i][0] * w)} ${f(p[i][1] * h)}L${f((p[i][0] + (p[i + 1][0] - p[i][0]) * part(i + 1)) * w)} ${f((p[i][1] + (p[i + 1][1] - p[i][1]) * part(i + 1)) * h)}`,
                line(c.two, 2.5),
              )
            : '');
      p.forEach(([a, b], i) => {
        const v = Math.max(0, part(i) * 2 - 1),
          lit = on(i) || v > 0,
          z = h * (on(i) ? 0.17 : 0.1 + 0.07 * v + 0.08 * Math.sin(Math.PI * v)),
          x = a * w,
          y = b * h,
          d = z * 0.2;
        o += P(
          `M${f(x)} ${f(y - z)}L${f(x + d)} ${f(y - d)}L${f(x + z)} ${f(y)}L${f(x + d)} ${f(y + d)}L${f(x)} ${f(y + z)}L${f(x - d)} ${f(y + d)}L${f(x - z)} ${f(y)}L${f(x - d)} ${f(y - d)}Z`,
          `fill="${lit ? c.two : c.bg}" stroke="${lit ? c.two : c.mut}" stroke-width="2"`,
        );
      });
      break;
    }
    case 'Dial': {
      const r = Math.min(w, h) / 2 - 4,
        cx = w / 2,
        cy = h / 2,
        L = r * 0.17,
        lit = isDark(c) ? c.acc : c.ink,
        pt = (a: number, q: number) => `${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))}`,
        rad = (k: number) => ((135 + 270 * k) * Math.PI) / 180;
      for (let i = 0; i <= 50; i++) {
        const big = i % 10 === 0;
        o += P(
          `M${pt(rad(i / 50), r)}L${pt(rad(i / 50), r - (big ? L * 1.5 : L))}`,
          `fill="none" stroke="${n && i / 50 <= n / N ? lit : c.line}" stroke-width="${big ? 4 : 2.5}"`,
        );
      }
      const a = rad(n / N);
      o += P(
        `M${pt(a, r * 0.98)}L${pt(a + 0.1, r * 0.62)}L${pt(a - 0.1, r * 0.62)}Z`,
        `fill="${c.acc}" stroke="${c.ink}" stroke-width="1.5"`,
      );
      break;
    }
    case 'Tiles': {
      const one = w / h > 2.5 || N < 4,
        g = 6,
        top = one ? N : Math.ceil(N / 2),
        b = one ? Math.min((w - (N - 1) * g) / N, h) : Math.min((w - (top - 1) * g) / top, (h - g) / 2),
        y0 = (h - (one ? b : 2 * b + g)) / 2;
      o = each(i => {
        const r2 = !one && i >= top,
          cnt = r2 ? N - top : top,
          x = (w - (cnt * b + (cnt - 1) * g)) / 2 + (r2 ? i - top : i) * (b + g),
          y = y0 + (r2 ? b + g : 0);
        let [p, q] = on(i) || part(i) ? [c.acc, c.two] : [c.line, c.card];
        if (i % 2) [p, q] = [q, p];
        const at = (u: number, v: number) => `${f(x + u * b)} ${f(y + v * b)}`,
          a = `fill="${q}"`,
          s = [
            P(`M${at(0, 0)}L${at(1, 0)}A${f(b)} ${f(b)} 0 0 1 ${at(0, 1)}Z`, a),
            P(`M${at(0, 0)}A${f(b / 2)} ${f(b / 2)} 0 0 0 ${at(1, 0)}ZM${at(0, 1)}A${f(b / 2)} ${f(b / 2)} 0 0 1 ${at(1, 1)}Z`, a),
            C(x + b / 2, y + b / 2, b * 0.34, a),
            P(`M${at(0.5, 0)}L${at(1, 0.5)}L${at(0.5, 1)}L${at(0, 0.5)}Z`, a),
            P(`M${at(0, 1)}L${at(0, 0)}L${at(1, 1)}Z`, a),
          ][i % 5];
        const t = part(i);
        return t
          ? `<g transform="translate(${f(x + b / 2)} ${f(y + b / 2)}) rotate(${f(-90 * (1 - t))}) scale(${f2(0.4 + 0.6 * t)}) translate(${f(-x - b / 2)} ${f(-y - b / 2)})">${B(x, y, b, b, `fill="${p}"`) + s}</g>`
          : B(x, y, b, b, `fill="${p}"`) + s;
      });
      break;
    }
    case 'Ticket': {
      const k = h * 0.09,
        m = h * 0.56,
        R = Math.min(h * 0.09, w * 0.075);
      o = P(
        `M10 0H${w - 10}Q${w} 0 ${w} 10V${f(m - k)}A${f(k)} ${f(k)} 0 0 0 ${w} ${f(m + k)}V${h - 10}Q${w} ${h} ${w - 10} ${h}H10Q0 ${h} 0 ${h - 10}V${f(m + k)}A${f(k)} ${f(k)} 0 0 0 0 ${f(m - k)}V10Q0 0 10 0Z`,
        `fill="${c.acc}"`,
      );
      o += P(`M${f(k * 1.8)} ${f(m)}H${f(w - k * 1.8)}`, line(c.on, 2, 'stroke-dasharray="3 6"'));
      o += each(
        i =>
          C(
            w * (0.5 + 0.18 * (i - (N - 1) / 2)),
            h * 0.79,
            R,
            `fill="${on(i) ? c.bg : c.acc}" stroke="${on(i) ? c.bg : c.on}" stroke-width="2"`,
          ) + (part(i) ? C(w * (0.5 + 0.18 * (i - (N - 1) / 2)), h * 0.79, R * part(i), `fill="${c.bg}"`) : ''),
      );
      break;
    }
    case 'Pulse': {
      const sw = Math.max(3, h * 0.03),
        x0 = Math.max(w * 0.03, sw * 3.2),
        u = (w - 2 * x0) / N,
        y = h * 0.56,
        seg = (i: number) => {
          const x = x0 + u * i,
            a = h * (i % 2 ? 0.3 : 0.4),
            v = Math.min(u, h * 0.5),
            x1 = x + (u - v) / 2;
          return `${f(x)} ${f(y)}L${f(x1 + v * 0.34)} ${f(y)}L${f(x1 + v * 0.46)} ${f(y - a)}L${f(x1 + v * 0.6)} ${f(y + a * 0.8)}L${f(x1 + v * 0.7)} ${f(y)}L${f(x + u)} ${f(y)}`;
        },
        path = (a: number, z: number) => 'M' + Array.from({ length: z - a }, (_, i) => seg(a + i)).join('L');
      if (whole < N) o += P(path(whole, N), line(c.line, sw));
      if (whole) o += P(path(0, whole), line(c.two, sw * 1.5));
      let [px, py] = [x0 + u * whole, y];
      if (part(whole) && whole < N) {
        // The dot runs along the line and leaves it lit
        const pts = seg(whole)
            .split('L')
            .map(t => t.split(' ').map(Number)),
          to = px + u * q0,
          k = Math.max(
            1,
            pts.findIndex(t => t[0] >= to),
          ),
          [a, b] = [pts[k - 1], pts[k]];
        [px, py] = [to, a[1] + ((b[1] - a[1]) * (to - a[0])) / Math.max(0.1, b[0] - a[0])];
        o += P(`M${[...pts.slice(0, k), [f(px), f(py)]].map(t => t.join(' ')).join('L')}`, line(c.two, sw * 1.5));
      }
      o += C(px, py, sw * 3.2, `fill="${c.two}" fill-opacity="0.25"`) + C(px, py, sw * 1.7, `fill="${c.two}"`);
      break;
    }
    case 'Fold': {
      const b = w / N,
        t = h * 0.2,
        H = Math.min(h * 0.78, b * 2.6),
        y0 = (h - H - t) / 2;
      o = each(i => {
        const [p, q] = i % 2 ? [0, t] : [t, 0];
        const m = part(i),
          panel = (z: number, a: string) =>
            P(
              `M${f(i * b)} ${f(y0 + p)}L${f((i + z) * b)} ${f(y0 + p + (q - p) * z)}V${f(y0 + p + (q - p) * z + H)}L${f(i * b)} ${f(y0 + p + H)}Z`,
              a,
            );
        return (
          panel(1, `fill="${on(i) ? (i % 2 ? c.two : c.acc) : i % 2 ? c.card : c.line}" stroke="${c.bg}" stroke-width="1"`) +
          (m ? panel(m, `fill="${i % 2 ? c.two : c.acc}"`) : '')
        );
      });
      break;
    }
    case 'Poster': {
      const g = Math.min(6, h * 0.05),
        wide = w / h > 2.5,
        b = wide ? (w - (N - 1) * g) / N : (h - (N - 1) * g) / N;
      const bar = (i: number, k: number, a: string) =>
        wide ? B(i * (b + g) + 1, 1, (b - 2) * k, h - 2, a) : B(1, (N - 1 - i) * (b + g) + 1, (w - 2) * k, b - 2, a);
      o = each(
        i =>
          bar(i, 1, `fill="${on(i) ? c.ink : c.bg}" stroke="${c.ink}" stroke-width="2"`) +
          (part(i) ? bar(i, part(i), `fill="${c.ink}"`) : ''),
      );
      break;
    }
    case 'Weave': {
      const v = w / N,
        s = v * 0.62,
        rows = Math.max(2, Math.min(4, Math.round(h / Math.min(v, h / 2)))),
        q = h / rows,
        hb = q * 0.55,
        col = (i: number) => (on(i) ? c.acc : c.line);
      o = each(
        i =>
          B(i * v + (v - s) / 2, 0, s, h, `fill="${col(i)}"`) +
          (part(i) ? B(i * v + (v - s) / 2, 0, s, h * part(i), `fill="${c.acc}"`) : ''),
      );
      for (let j = 0; j < rows; j++) {
        const y = j * q + (q - hb) / 2;
        o += B(0, y, w, hb, `fill="${c.two}"`);
        o += each(i =>
          (i + j) % 2
            ? ''
            : B(
                i * v + (v - s) / 2,
                y - 1,
                s,
                hb + 2,
                `fill="${part(i) && y + hb / 2 < h * part(i) ? c.acc : col(i)}" stroke="${c.bg}" stroke-width="1.5"`,
              ),
        );
      }
      break;
    }
    case 'Domino': {
      // Tiles fall to the left, onto the one before; the first one falls against a ball. t: how thick a tile is for its height.
      const t = N > 5 ? 0.36 : 0.48,
        A = 36,
        a = (A * Math.PI) / 180,
        gap = t / Math.cos(a), // tiles that lie on each other just touch
        ball = 0.125,
        reach = 0.6, // room on the left for the ball and the first tile
        wide = reach + gap * (N - 1) + t,
        H = Math.min(h * 0.8, (w * 0.96) / wide),
        T = t * H,
        x0 = (w - wide * H) / 2 + reach * H,
        F = (h + H) / 2,
        sw = Math.max(1, H * 0.022),
        dot = (x: number, y: number, k: number, col: string) => {
          // The dots of one half, 1 to 6
          const at: [number, number][] = [];
          if (k % 2) at.push([0, 0]);
          if (k > 1) at.push([-1, -1], [1, 1]);
          if (k > 3) at.push([1, -1], [-1, 1]);
          if (k > 5) at.push([-1, 0], [1, 0]);
          return at.map(([u, v]) => C(x + u * T * 0.25, y + v * H * 0.125, T * 0.095, `fill="${col}"`)).join('');
        },
        // A round corner stands a little lower when it is turned
        low = (turn: number) => T * 0.16 * (Math.sin((turn * Math.PI) / 180) + Math.cos((turn * Math.PI) / 180) - 1),
        tile = (x: number, turn: number, fill: string, edge: string, op = 1) =>
          `<g transform="translate(${f(x)} ${f(F + low(turn))}) rotate(${f(-turn)})"${op < 1 ? ` opacity="${f2(op)}"` : ''}>${
            B(sw / 2, -H + sw / 2, T - sw, H - sw, `rx="${f(T * 0.16)}" fill="${fill}" stroke="${edge}" stroke-width="${f(sw)}"`) +
            P(`M${f(T * 0.18)} ${f(-H / 2)}H${f(T * 0.82)}`, line(edge === fill ? c.on : edge, sw))
          }`,
        r = ball * H,
        // The ball touches the floor and the first tile when that has fallen
        bx = x0 - r / Math.tan((Math.PI / 2 - a) / 2);
      o = P(`M${f(Math.max(2, w * 0.02))} ${f(F + sw)}H${f(w - Math.max(2, w * 0.02))}`, line(c.line, Math.max(2, H * 0.035)));
      o += C(bx, F - r, r, `fill="${c.two}"`);
      o += each(i => {
        const x = x0 + i * gap * H,
          m = part(i),
          // It hesitates, then falls faster and faster
          turn = on(i) ? A : A * m * m,
          pips = (col: string) => (T < 11 ? '' : dot(T / 2, -H * 0.75, (i % 6) + 1, col) + dot(T / 2, -H * 0.25, ((i + 1) % 6) + 1, col));
        return (
          (on(i) ? tile(x, turn, c.acc, c.acc) + pips(c.on) : tile(x, turn, c.card, c.mut) + pips(c.mut)) +
          '</g>' +
          (m ? tile(x, turn, c.acc, c.acc, m) + pips(c.on) + '</g>' : '')
        );
      });
      break;
    }
    case 'Tune': {
      const g = Math.min(h * 0.105, w * 0.1), // from line to line
        y0 = h * 0.59,
        lx = w * 0.02,
        rx = w * 0.98,
        clef = w / h > 1.25 || N < 3 ? Math.min(g * 3.4, w * 0.2) : 0, // left out where the notes need the room
        x0 = lx + clef,
        s = (rx - g * 1.3 - x0) / N,
        e = Math.min(g * 0.66, s * 0.3), // half a note head
        sw = Math.max(1.6, e * 0.3),
        pos = [-2, 0, 1, 3, 2, 0, 1, -1], // half steps above the middle line
        X = (i: number) => x0 + s * (i + 0.5),
        Y = (i: number) => y0 - (pos[i % 8] * g) / 2,
        // Two notes share a beam. A note that is alone ends in a flag.
        pair = (i: number) => (i % 2 ? i - 1 : i + 1 < N ? i + 1 : -1),
        top = (i: number) => {
          const j = pair(i),
            z = 2.7 * g;
          return j < 0 ? Y(i) - z : Math.min(Y(i), Y(j)) - z + (Y(i) - Y(j)) * 0.22;
        },
        head = (x: number, y: number, a: string) =>
          `<ellipse cx="0" cy="0" rx="${f(e * 1.08)}" ry="${f(e * 0.78)}" transform="translate(${f(x)} ${f(y)}) rotate(-22)" ${a}/>`,
        stem = (i: number) => `M${f(X(i) + e * 0.92)} ${f(Y(i) - e * 0.3)}V${f(top(i))}`,
        lw = Math.max(1, g * 0.09);
      for (let k = -2; k <= 2; k++) o += P(`M${f(lx)} ${f(y0 + k * g)}H${f(rx)}`, line(c.line, lw));
      // The clef for low voices, and the double line at the end
      if (clef > 14) {
        const x = lx + g * 0.75,
          y = y0 - g;
        o += C(x, y, g * 0.3, `fill="${c.mut}"`);
        o += P(
          `M${f(x - g * 0.2)} ${f(y - g * 0.15)}C${f(x - g * 0.1)} ${f(y - g * 1.15)} ${f(x + g * 1.55)} ${f(y - g * 1.2)} ${f(x + g * 1.5)} ${f(y + g * 0.35)}C${f(x + g * 1.45)} ${f(y + g * 1.5)} ${f(x + g * 0.5)} ${f(y + g * 2.3)} ${f(x - g * 0.45)} ${f(y + g * 2.7)}`,
          line(c.mut, Math.max(1.5, g * 0.2)),
        );
        o += C(x + g * 2, y - g * 0.45, g * 0.14, `fill="${c.mut}"`) + C(x + g * 2, y + g * 0.45, g * 0.14, `fill="${c.mut}"`);
      }
      const end = n >= N ? c.acc : c.mut;
      o += P(`M${f(rx - g * 0.55)} ${f(y0 - 2 * g)}V${f(y0 + 2 * g)}`, line(end, Math.max(1.2, lw)));
      o += P(`M${f(rx - g * 0.1)} ${f(y0 - 2 * g)}V${f(y0 + 2 * g)}`, line(end, Math.max(2.4, g * 0.28)));
      o += each(i => {
        const m = part(i),
          ghost = () =>
            P(stem(i), line(c.mut, sw * 0.6)) + head(X(i), Y(i), `fill="${c.bg}" stroke="${c.mut}" stroke-width="${f(sw * 0.8)}"`),
          j = pair(i),
          x = X(i) + e * 0.92,
          full = P(stem(i), line(c.acc, sw)) + head(X(i), Y(i), `fill="${c.acc}"`),
          flag =
            j < 0
              ? P(
                  `M${f(x)} ${f(top(i))}C${f(x)} ${f(top(i) + g * 0.8)} ${f(x + g * 1.1)} ${f(top(i) + g * 0.8)} ${f(x + g * 0.7)} ${f(top(i) + g * 1.8)}`,
                  line(c.two, sw * 1.25),
                )
              : '',
          // The beam grows from the first note to the second
          beam = (z: number) =>
            i % 2
              ? P(
                  `M${f(X(i - 1) + e * 0.92)} ${f(top(i - 1))}L${f(X(i - 1) + e * 0.92 + s * z)} ${f(top(i - 1) + (top(i) - top(i - 1)) * z)}`,
                  `fill="none" stroke="${c.two}" stroke-width="${f(sw * 2.2)}"`,
                )
              : '';
        if (on(i)) return beam(1) + full + flag;
        // The note comes down onto its line
        return ghost() + (m ? beam(m) + `<g transform="translate(0 ${f(-(1 - m) * h * 0.16)})" opacity="${f2(m)}">${full + flag}</g>` : '');
      });
      break;
    }
    case 'Bridge': {
      const k = Math.min(1, h / 90),
        bank = w * 0.045,
        s = (w - 2 * bank) / N,
        deck = h * 0.36, // where the road is
        foot = h * 0.9,
        thick = Math.max(3, h * 0.075),
        pier = Math.min(s * 0.22, h * 0.13), // full width of a pier
        ra = (s - pier) / 2,
        rise = Math.min(ra, foot - deck - thick - h * 0.06), // an arch is round, or flat where there is no room
        spring = deck + thick + rise,
        x0 = bank,
        // The underside of span i up to u of its width, from right to left
        under = (i: number, u: number) => {
          const X = x0 + i * s,
            pts: [number, number][] = [[X, foot]];
          if (u * s > pier / 2) {
            pts.push([X + pier / 2, foot]);
            const z = Math.min(1, (u * s - pier / 2) / (2 * ra));
            for (let j = 0; j <= 24; j++) {
              // More points where the arch is steep
              const v = ((1 - Math.cos((j / 24) * Math.PI)) / 2) * z;
              pts.push([X + pier / 2 + 2 * ra * v, spring - rise * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2))]);
            }
            if (u * s > s - pier / 2) pts.push([X + s - pier / 2, foot], [X + u * s, foot]);
          } else pts.push([X + u * s, foot]);
          return pts;
        },
        span = (i: number, u: number, a: string) =>
          P(
            `M${f(x0 + i * s)} ${f(deck)}H${f(x0 + (i + u) * s)}${under(i, u)
              .reverse()
              .map(p => `L${f(p[0])} ${f(p[1])}`)
              .join('')}Z`,
            a,
          );
      // The valley with its two banks
      o = P(
        `M0 ${f(deck)}H${f(bank)}V${f(foot - h * 0.03)}Q${f(w * 0.3)} ${f(foot + h * 0.05)} ${f(w / 2)} ${f(foot + h * 0.02)}T${f(w - bank)} ${f(foot - h * 0.03)}V${f(deck)}H${w}V${h}H0Z`,
        `fill="${c.line}"`,
      );
      // What is still to build is only a plan
      o += each(i =>
        on(i)
          ? ''
          : span(
              i,
              1,
              `fill="none" stroke="${c.mut}" stroke-width="${f(1.6 * k + 0.2)}" stroke-dasharray="${f(5 * k)} ${f(4 * k)}" stroke-linejoin="round"`,
            ),
      );
      o += each(i => {
        const u = on(i) ? 1 : part(i);
        if (!u) return '';
        const kx = x0 + (i + 0.5) * s,
          kw = Math.min(s * 0.09, h * 0.05);
        return (
          span(i, u, `fill="${c.acc}" stroke="${c.acc}" stroke-width="1"`) +
          // The keystone holds the arch
          (u > 0.56
            ? P(
                `M${f(kx - kw)} ${f(deck + 1)}H${f(kx + kw)}L${f(kx + kw * 0.6)} ${f(deck + thick + 1)}H${f(kx - kw * 0.6)}Z`,
                `fill="${c.two}"`,
              )
            : '')
        );
      });
      // The road is as long as what is built, with a flag at its end
      const fx = x0 + s * n,
        fh = h * 0.26;
      o += P(`M0 ${f(deck)}H${f(n >= N ? w : fx)}`, `fill="none" stroke="${c.ink}" stroke-width="${f(Math.max(2, h * 0.026))}"`);
      const back = fx + fh * 0.8 > w ? -1 : 1;
      o += P(`M${f(fx)} ${f(deck)}V${f(deck - fh)}`, line(c.ink, Math.max(1.6, h * 0.016)));
      o += P(
        `M${f(fx)} ${f(deck - fh)}L${f(fx + back * fh * 0.72)} ${f(deck - fh * 0.74)}L${f(fx)} ${f(deck - fh * 0.48)}Z`,
        `fill="${c.two}"`,
      );
      break;
    }
    case 'Street': {
      const s = Math.min(w / (N + 0.3), h * 0.72),
        // Many small houses in a high picture get a wider road, so they do not sit at its bottom
        G = h - Math.max(h * 0.1, Math.min(h * 0.27, (h - s * 1.8) * 0.34)),
        x0 = (w - s * N) / 2,
        dark = isDark(c),
        lit = dark ? c.acc : c.card,
        sw = Math.max(1, Math.min(2, s * 0.03)),
        // Width and height of a house for its place, then its roof, and its windows as columns and rows
        kinds: [number, number, string, number, number][] = [
          [0.86, 0.5, 'gable', 2, 1],
          [0.7, 0.78, 'flat', 2, 3],
          [0.9, 0.56, 'hip', 3, 1],
          [0.74, 0.66, 'step', 2, 2],
          [0.84, 0.5, 'shed', 2, 1],
          [0.66, 0.8, 'gable', 1, 3],
          [0.88, 0.6, 'flat', 3, 2],
          [0.8, 0.52, 'hip', 2, 1],
        ];
      o = each(i => {
        const [a, b, roof, cols, rows] = kinds[i % 8],
          W = s * a,
          x = x0 + s * i + (s - W) / 2,
          H = Math.min(G * 0.97, s * 2.15) * b,
          y = G - H,
          t = Math.min(H * 0.36, W * 0.42),
          d =
            roof === 'gable'
              ? `M${f(x)} ${f(G)}V${f(y + t)}L${f(x + W / 2)} ${f(y)}L${f(x + W)} ${f(y + t)}V${f(G)}Z`
              : roof === 'hip'
                ? `M${f(x)} ${f(G)}V${f(y + t)}L${f(x + W * 0.24)} ${f(y)}H${f(x + W * 0.76)}L${f(x + W)} ${f(y + t)}V${f(G)}Z`
                : roof === 'shed'
                  ? `M${f(x)} ${f(G)}V${f(y + t)}L${f(x + W)} ${f(y)}V${f(G)}Z`
                  : roof === 'step'
                    ? `M${f(x)} ${f(G)}V${f(y + t)}H${f(x + W * 0.18)}V${f(y + t / 2)}H${f(x + W * 0.34)}V${f(y)}H${f(x + W * 0.66)}V${f(y + t / 2)}H${f(x + W * 0.82)}V${f(y + t)}H${f(x + W)}V${f(G)}Z`
                    : `M${f(x)} ${f(G)}V${f(y)}H${f(x + W * 0.62)}V${f(y - H * 0.08)}H${f(x + W * 0.82)}V${f(y)}H${f(x + W)}V${f(G)}Z`,
          m = part(i),
          // Windows between the roof and the door
          wt = roof === 'flat' ? y + H * 0.1 : y + t * 1.02,
          dh = Math.min(s * 0.3, H * 0.3),
          free = G - dh - s * 0.05 - wt,
          ww = Math.min((W * 0.74) / (cols * 1.5), (free / rows) * 0.7),
          wh = Math.min(ww * 1.25, (free / rows) * 0.74),
          gx = W / (cols + 0.35),
          cells = Array.from({ length: cols * rows }, (_, j) => [
            x + W / 2 + ((j % cols) - (cols - 1) / 2) * gx - ww / 2,
            wt + (free / rows) * (Math.floor(j / cols) + 0.5) - wh / 2,
          ]),
          // Lights go on one after the other
          bright = (j: number) => on(i) || (m > 0.25 && (m - 0.25) / 0.75 >= (j + 1) / cells.length),
          door = (col: string) =>
            P(
              `M${f(x + W / 2 - s * 0.075)} ${f(G)}V${f(G - dh * 0.62)}A${f(s * 0.075)} ${f(s * 0.075)} 0 0 1 ${f(x + W / 2 + s * 0.075)} ${f(G - dh * 0.62)}V${f(G)}Z`,
              `fill="${col}"`,
            );
        return (
          (on(i)
            ? P(d, `fill="${c.two}" stroke="${c.two}" stroke-width="${f(sw)}" stroke-linejoin="round"`)
            : P(d, `fill="${c.card}" stroke="${c.mut}" stroke-width="${f(sw)}" stroke-linejoin="round"`)) +
          (m ? P(d, `fill="${c.two}" fill-opacity="${f2(Math.min(1, m * 1.6))}"`) : '') +
          cells
            .map(([p, q], j) => B(p, q, ww, wh, `rx="${f(ww * 0.12)}" fill="${bright(j) ? lit : on(i) || m > 0.3 ? c.bg : c.line}"`))
            .join('') +
          (s > 22 ? door(on(i) || m > 0.3 ? c.bg : c.line) : '')
        );
      });
      // The street; in the app the card stands right below it
      o += P(`M0 ${f(G)}H${w}V${h}H0Z`, `fill="${c.acc}"`);
      if (h - G > h * 0.14)
        o += P(
          `M${f(w * 0.05)} ${f((G + h) / 2)}H${f(w * 0.95)}`,
          `fill="none" stroke="${c.on}" stroke-width="${f(h * 0.014 + 0.6)}" stroke-dasharray="${f(w * 0.06)} ${f(w * 0.06)}"`,
        );
      break;
    }
    case 'Zip': {
      const H = Math.min(h * 0.92, w * 0.72),
        y0 = h / 2,
        half = H / 2,
        x0 = Math.min(4, w * 0.03),
        x1 = w - x0,
        s = (x1 - x0) / N,
        puff = Math.min(H * 0.09, s * 0.16),
        xs = x0 + (x1 - x0) * Math.min(1, n / N), // where the slider is
        open = Math.min(H * 0.62, w * 0.42), // how long the jacket takes to open
        gap = H * 0.21,
        // Half the opening at x
        g = (x: number) => {
          const u = Math.min(1, Math.max(0, (x - xs) / open));
          return gap * u * u * (3 - 2 * u);
        },
        // Every must-do is one quilted part. The outside bulges, the seams pull it in.
        edge = (i: number, x: number) => half - puff + puff * Math.sqrt(Math.max(0, 1 - Math.pow((2 * (x - x0 - i * s)) / s - 1, 4))),
        quilt = (i: number, a: number, b: number, col: string) =>
          [-1, 1]
            .map(d => {
              const K = 28,
                X = (j: number) => a + ((b - a) * (1 - Math.cos((Math.PI * j) / K))) / 2,
                out = Array.from({ length: K + 1 }, (_, j) => `${f(X(j))} ${f(y0 + d * edge(i, X(j)))}`),
                inn = Array.from({ length: K + 1 }, (_, j) => `${f(X(K - j))} ${f(y0 + d * g(X(K - j)))}`);
              return P(`M${out.join('L')}L${inn.join('L')}Z`, `fill="${col}" stroke="${col}" stroke-width="0.6"`);
            })
            .join('');
      o = each(i => {
        const a = x0 + i * s,
          b = a + s;
        return on(i) ? quilt(i, a, b, c.acc) : part(i) ? quilt(i, xs, b, c.line) + quilt(i, a, xs, c.acc) : quilt(i, a, b, c.line);
      });
      // Seams stop before the zip
      for (let i = 1; i < N; i++) {
        const x = x0 + i * s;
        o += [-1, 1]
          .map(d =>
            P(
              `M${f(x)} ${f(y0 + d * (half - puff * 0.4))}V${f(y0 + d * Math.min(half * 0.8, g(x) + H * 0.13))}`,
              line(c.bg, Math.max(1.4, H * 0.016)),
            ),
          )
          .join('');
      }
      // Teeth: closed ones meet in the middle, open ones stand on their own side
      const tz = Math.max(3, H * 0.045),
        th = Math.max(2.4, H * 0.062);
      for (let i = 0, x = x0 + tz; x < x1 - tz * 0.5; x += tz, i++) {
        const d = i % 2 ? 1 : -1,
          shut = x < xs;
        o += B(
          x - tz * 0.29,
          y0 + d * g(x) - th / 2 + (shut ? d * th * 0.22 : -d * th * 0.1),
          tz * 0.58,
          th,
          `rx="${f(tz * 0.14)}" fill="${shut ? c.on : c.mut}"`,
        );
      }
      // The slider with its puller
      const z = Math.min(H * 0.19, w * 0.13),
        px = Math.min(x1 - z * 0.62, Math.max(x0 + z * 0.62, xs));
      o += P(
        `M${f(px - z * 0.42)} ${f(y0 - z * 0.42)}L${f(px + z * 0.5)} ${f(y0 - z * 0.72)}Q${f(px + z * 0.66)} ${f(y0)} ${f(px + z * 0.5)} ${f(y0 + z * 0.72)}L${f(px - z * 0.42)} ${f(y0 + z * 0.42)}Q${f(px - z * 0.58)} ${f(y0)} ${f(px - z * 0.42)} ${f(y0 - z * 0.42)}Z`,
        `fill="${c.two}" stroke="${c.bg}" stroke-width="${f(Math.max(1, z * 0.09))}"`,
      );
      o += P(
        `M${f(px - z * 0.17)} ${f(y0)}H${f(px + z * 0.17)}L${f(px + z * 0.3)} ${f(y0 + z * 1.45)}Q${f(px)} ${f(y0 + z * 1.85)} ${f(px - z * 0.3)} ${f(y0 + z * 1.45)}Z`,
        `fill="${c.two}" stroke="${c.bg}" stroke-width="${f(Math.max(1, z * 0.09))}" stroke-linejoin="round"`,
      );
      o += C(px, y0 + z * 1.28, z * 0.11, `fill="${c.bg}"`);
      break;
    }
    case 'Kite': {
      const up = Math.min(1, n / N),
        long = w / h > 1.35,
        K = Math.min(h * 0.62, w * (long ? 0.3 : 0.52)), // from top to bottom of the kite
        // It hangs a little lower while the tail is bare
        kx = long ? Math.max(K * 0.52, w * 0.19) : K * 0.56,
        ky = K * 0.56 + h * 0.07 * (1 - up),
        turn = -38 + 6 * up,
        a = (turn * Math.PI) / 180,
        at = (x: number, y: number): [number, number] => [
          kx + K * (x * Math.cos(a) - y * Math.sin(a)),
          ky + K * (x * Math.sin(a) + y * Math.cos(a)),
        ],
        q = (x: number, y: number) => at(x, y).map(f).join(' '),
        [T, L, R, D, M] = [q(0, -0.5), q(-0.36, -0.12), q(0.36, -0.12), q(0, 0.5), q(0, -0.12)],
        [tx, ty] = at(0, 0.5),
        ex = w * 0.96,
        ey = long ? h * 0.62 : h * 0.8,
        amp = long ? h * 0.2 : h * 0.13,
        // The tail swings once on its way
        pts = Array.from({ length: 81 }, (_, j) => {
          const u = j / 80,
            wave = Math.sin(u * 2 * Math.PI) * amp * Math.min(1, u * 2.5) ** 1.5;
          return long
            ? [tx + (ex - tx) * u, ty + (ey - ty) * u + wave]
            : [tx + (ex - tx) * u + wave * 0.75, ty + (ey - ty) * u - wave * 0.75];
        }),
        len = [0];
      for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      const all = len[80],
        z = Math.min(h * 0.115, w * 0.09, (all / (N + 0.4)) * 0.44), // half a bow
        spot = (i: number) => {
          const to = z * 1.2 + (all - z * 2.3) * (N === 1 ? 0.6 : (i + 0.35) / (N - 0.65)),
            j = Math.max(
              1,
              len.findIndex(v => v >= to),
            ),
            [p, r] = [pts[j - 1], pts[j]],
            v = (to - len[j - 1]) / Math.max(0.01, len[j] - len[j - 1]);
          return [p[0] + (r[0] - p[0]) * v, p[1] + (r[1] - p[1]) * v, (Math.atan2(r[1] - p[1], r[0] - p[0]) * 180) / Math.PI];
        },
        thin = Math.max(1.4, h * 0.014);
      // The line to the hand
      o = P(`M${M}Q${f(kx * 0.62)} ${f(h * 0.78)} ${f(w * 0.02)} ${f(h * 0.985)}`, line(c.mut, thin * 0.8));
      o += P(`M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}`, line(c.mut, thin));
      o += P(`M${T}L${M}L${L}Z M${D}L${M}L${R}Z`, `fill="${c.two}"`) + P(`M${T}L${M}L${R}Z M${D}L${M}L${L}Z`, `fill="${c.acc}"`);
      o += P(`M${T}L${D}M${L}L${R}`, line(c.bg, thin)) + P(`M${T}L${R}L${D}L${L}Z`, line(c.ink, thin));
      o += each(i => {
        const [x, y, d] = spot(i),
          m = part(i),
          // Two loops and a knot, across the tail
          bow = (k: number, spin: number, a1: string) =>
            `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(d + 90 + spin)}) scale(${f2(k)})">${P(
              `M0 0L${f(-z * 1.05)} ${f(-z * 0.78)}Q${f(-z * 1.45)} 0 ${f(-z * 1.05)} ${f(z * 0.78)}ZM0 0L${f(z * 1.05)} ${f(-z * 0.78)}Q${f(z * 1.45)} 0 ${f(z * 1.05)} ${f(z * 0.78)}Z`,
              a1,
            )}${C(0, 0, z * 0.24, `fill="${a1.includes(c.mut) ? c.mut : c.ink}"`)}</g>`;
        return (
          (on(i)
            ? ''
            : bow(
                0.8,
                0,
                `fill="${c.bg}" stroke="${c.mut}" stroke-width="${f(thin)}" stroke-dasharray="${f(thin * 1.6)} ${f(thin * 1.6)}"`,
              )) + (on(i) ? bow(1, 0, `fill="${c.acc}"`) : m ? bow(0.3 + 0.7 * m, 120 * (1 - m), `fill="${c.acc}"`) : '')
        );
      });
      break;
    }
    case 'Orbit': {
      const dark = isDark(c),
        // As many rows as make the planets largest. The trip starts at the bottom left and turns at the end of a row.
        size = (k: number) => Math.min(w / (Math.ceil(N / k) + 0.45), h / k / 1.64),
        rows = [2, 3].reduce((a, k) => (size(k) > size(a) * 1.12 ? k : a), 1),
        cols = Math.ceil(N / rows),
        u = size(rows),
        ch = h / rows,
        Z = Math.min(u * (u < 45 ? 0.95 : 0.7), ch * 0.4), // how tall the astronaut is: larger for its planets in a small picture
        kinds = [0.6, 0.86, 0.6, 0.74, 0.8, 0.84, 0.56, 0.58, 0.82],
        sway = [0.8, 0.25, 0.85, 0.1, 0.7, 0.2, 0.9, 0.3, 0.7],
        balls = Array.from({ length: N }, (_, i) => {
          const row = Math.floor(i / cols),
            k = i % cols,
            R = (u * kinds[i % 9]) / 2,
            sx = (w - u * 0.4) / cols,
            x0 = u * 0.22 + sx * (k + 0.5),
            top = h - ch * (row + 1),
            free = Math.max(0, ch - Z * 1.12 - 2 * R - ch * 0.05);
          return { x: row % 2 ? w - x0 : x0, y: top + Z * 1.12 + R + free * (N === 1 ? 0.6 : sway[i % 9]), R };
        }),
        first = balls[0],
        start = { x: Math.max(Z * 0.1, first.x - first.R - Z), y: Math.min(h - Z * 0.2, first.y + first.R * 0.7) },
        // The way from planet to planet, as soft curves
        stops = [{ x: start.x, y: start.y }, ...balls],
        leg = (i: number) => {
          const [a, b] = [stops[i], stops[i + 1]],
            p = stops[i - 1] ?? a,
            q = stops[i + 2] ?? b;
          return [a.x, a.y, a.x + (b.x - p.x) / 6, a.y + (b.y - p.y) / 6, b.x - (q.x - a.x) / 6, b.y - (q.y - a.y) / 6, b.x, b.y];
        },
        way = (i: number) => {
          const v = leg(i).map(f);
          return `M${v[0]} ${v[1]}C${v[2]} ${v[3]} ${v[4]} ${v[5]} ${v[6]} ${v[7]}`;
        },
        sw = Math.max(1.2, u * 0.022),
        // A planet of kind k around 0 0. body is its colour, more the colour of its bands and rings.
        planet = (i: number, body: string, more: string, plan: boolean) => {
          const k = i % 9,
            R = balls[i].R,
            fine = R > 7,
            shade = `fill="${c.bg}" fill-opacity="0.3"`,
            ink = plan ? line(c.mut, sw * 0.7) : '',
            pit = (x: number, y: number, q: number) => C(x * R, y * R, q * R, plan ? ink : shade),
            // The part of the ball between two heights
            band = (a: number, b: number) => {
              const [p, q] = [a, b].map(v => Math.sqrt(1 - v * v) * R);
              return P(
                `M${f(-p)} ${f(a * R)}H${f(p)}A${f(R)} ${f(R)} 0 0 1 ${f(q)} ${f(b * R)}H${f(-q)}A${f(R)} ${f(R)} 0 0 1 ${f(-p)} ${f(a * R)}Z`,
                plan ? ink : `fill="${more}"`,
              );
            },
            ring = (q: number, front: boolean, th: number) =>
              P(
                front
                  ? `M${f(-q * R)} 0A${f(q * R)} ${f(q * R * 0.3)} 0 0 0 ${f(q * R)} 0`
                  : `M${f(-q * R)} 0A${f(q * R)} ${f(q * R * 0.3)} 0 0 1 ${f(q * R)} 0`,
                line(plan ? c.mut : more, plan ? sw : R * th),
              ),
            blob = (d: number[], x = '') =>
              P(
                `M${d.map((v, j) => (j % 2 ? f(v * R) : `${j === 2 ? 'C' : ''}${f(v * R)}`)).join(' ')}Z`,
                x || (plan ? ink : `fill="${more}"`),
              ),
            turn = [0, -14, -20, 0, 0, 18, 0, 22, -30][k];
          let t = '';
          if (k === 2) t += ring(1.62, false, 0.2);
          if (k === 7) t += ring(1.42, false, 0.12) + ring(1.78, false, 0.12);
          t += C(0, 0, R, plan ? `fill="${c.bg}" stroke="${c.mut}" stroke-width="${f(sw)}"` : `fill="${body}"`);
          if (fine) {
            if (k === 0) t += pit(-0.35, -0.3, 0.26) + pit(0.38, 0.12, 0.2) + pit(-0.12, 0.5, 0.16);
            if (k === 1) t += band(-0.62, -0.36) + band(-0.08, 0.26) + band(0.56, 0.74);
            if (k === 3)
              t +=
                blob([
                  -0.86, -0.2, -0.7, -0.75, 0.1, -0.9, 0.05, -0.5, 0, -0.2, -0.45, -0.3, -0.4, 0.1, -0.4, 0.4, -0.85, 0.3, -0.86, -0.2,
                ]) +
                blob([0.2, 0.3, 0.3, -0.15, 0.95, -0.2, 0.86, 0.25, 0.75, 0.7, 0.4, 0.85, 0.25, 0.75, 0.15, 0.65, 0.15, 0.5, 0.2, 0.3]);
            if (k === 4) t += band(-0.97, -0.6) + pit(0.3, 0.1, 0.34) + pit(-0.45, 0.25, 0.17) + pit(-0.05, 0.68, 0.13);
            if (k === 5)
              t +=
                band(-0.45, -0.22) +
                band(0.3, 0.62) +
                `<ellipse cx="${f(R * 0.3)}" cy="${f(R * 0.04)}" rx="${f(R * 0.26)}" ry="${f(R * 0.14)}" ${plan ? ink : `fill="${more}"`}/>`;
            if (k === 6) t += band(0.1, 0.4);
            if (k === 8) t += band(-0.8, -0.55) + band(-0.3, -0.1) + band(0.15, 0.3) + band(0.5, 0.8);
            // The side away from the sun
            if (!plan)
              t = `${t}<g transform="rotate(${-turn})">${P(`M${f(R * 0.26)} ${f(-R * 0.966)}A${f(R)} ${f(R)} 0 0 1 ${f(R * 0.26)} ${f(R * 0.966)}A${f(R * 1.25)} ${f(R * 1.25)} 0 0 0 ${f(R * 0.26)} ${f(-R * 0.966)}Z`, `fill="${c.bg}" fill-opacity="0.2"`)}</g>`;
          }
          if (k === 2) t += ring(1.62, true, 0.2);
          if (k === 7) t += ring(1.42, true, 0.12) + ring(1.78, true, 0.12);
          if (k === 6 || k === 3)
            t += C(
              R * (k === 6 ? 1.5 : 1.18),
              R * (k === 6 ? -0.5 : -0.78),
              R * (k === 6 ? 0.34 : 0.2),
              plan ? `fill="${c.bg}" stroke="${c.mut}" stroke-width="${f(sw * 0.8)}"` : `fill="${more}"`,
            );
          return `<g transform="translate(${f(balls[i].x)} ${f(balls[i].y)}) rotate(${turn})">${t}</g>`;
        };
      // Where the astronaut is, by the feet: floats above a planet, stands on the last one, hops in between
      const big = Z > 26,
        done = n >= N,
        over = (i: number): [number, number, number] =>
          i < 0
            ? [Math.max(Z * 0.62, first.x - first.R - Z * 0.12), first.y - first.R + Z * 0.02, -16]
            : i === N - 1
              ? [balls[i].x, balls[i].y - balls[i].R + Z * 0.02, 0]
              : [balls[i].x + (big ? balls[i].R * 0.3 : 0), balls[i].y - balls[i].R - (big ? Z * 0.09 : 0), big ? 13 : 0],
        from = over(Math.min(N, whole) - 1),
        to = over(Math.min(N - 1, whole)),
        m = done ? 0 : q0,
        hop = Math.sin(Math.PI * m),
        ax = Math.min(w - Z * 0.5, Math.max(Z * 0.55, from[0] + (to[0] - from[0]) * m)),
        ay = Math.max(Z * 1.02, from[1] + (to[1] - from[1]) * m - hop * Z * 0.35),
        tilt = from[2] + (to[2] - from[2]) * m + hop * 16;
      // By day the sun comes up behind it all
      if (!dark)
        o +=
          C(w * 0.5, h * 1.12, Math.min(w * 0.5, h * 0.86), `fill="${c.two}" fill-opacity="0.13"`) +
          C(w * 0.5, h * 1.12, Math.min(w * 0.35, h * 0.58), `fill="${c.two}" fill-opacity="0.16"`);
      // Stars come out as the day fills
      const sky = Array.from({ length: 22 }, (_, i) => [
        w * ((0.07 + i * 0.618) % 1),
        h * (0.04 + 0.92 * ((0.31 + i * 0.7549) % 1)),
      ]).filter(
        ([x, y]) =>
          x > 4 &&
          x < w - 4 &&
          balls.every(b => Math.hypot(b.x - x, b.y - y) > b.R * 1.75 + 3) &&
          Math.hypot(ax - x, ay - Z / 2 - y) > Z * 0.75,
      );
      o += sky
        .map(([x, y], i) => {
          const lit = i < (n / N) * sky.length,
            z = Math.max(0.8, h * 0.0085) * (1 + (i % 3) * 0.35),
            k = z * 3.4;
          return lit && i % 3 === 0 && h > 50
            ? P(
                `M${f(x)} ${f(y - k)}Q${f(x)} ${f(y)} ${f(x + k)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + k)}Q${f(x)} ${f(y)} ${f(x - k)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - k)}Z`,
                `fill="${dark ? c.ink : c.two}"`,
              )
            : C(x, y, z, `fill="${lit ? (dark ? c.ink : c.two) : c.mut}"${lit ? '' : ' fill-opacity="0.5"'}`);
        })
        .join('');
      o += each(
        i =>
          P(way(i), line(on(i) ? c.ink : c.mut, on(i) ? sw * 1.2 : sw, on(i) ? '' : `stroke-dasharray="0.1 ${f(sw * 3.6)}"`)) +
          (part(i)
            ? P(way(i), line(c.ink, sw * 1.2, dash(Math.hypot(stops[i + 1].x - stops[i].x, stops[i + 1].y - stops[i].y) * 1.08, part(i))))
            : ''),
      );
      o += each(i => {
        const [a, b] = i % 2 ? [c.two, c.acc] : [c.acc, c.two],
          v = Math.max(0, part(i) * 2 - 1);
        return on(i) ? planet(i, a, b, false) : planet(i, a, b, true) + (v ? `<g opacity="${f2(v)}">${planet(i, a, b, false)}</g>` : '');
      });
      // The flag on the last planet
      if (done) {
        const b = balls[N - 1],
          d = b.x + Z * 0.93 > w ? -1 : 1, // to the left where the picture ends
          x = b.x + d * Z * 0.5,
          y = b.y - Math.sqrt(Math.max(0, b.R * b.R - Z * Z * 0.25)) + 1,
          t = y - Z * 0.95;
        o += P(`M${f(x)} ${f(y)}V${f(t)}`, line(c.ink, Math.max(1.2, Z * 0.05)));
        o += P(
          `M${f(x)} ${f(t)}H${f(x + d * Z * 0.44)}L${f(x + d * Z * 0.32)} ${f(t + Z * 0.15)}L${f(x + d * Z * 0.44)} ${f(t + Z * 0.3)}H${f(x)}Z`,
          `fill="${N % 2 ? c.two : c.acc}"`,
        );
      }
      // The line that holds the astronaut
      if (big && !done) {
        const b = whole ? balls[whole - 1] : { x: 0, y: ay + Z * 0.1, R: 0 },
          [bx, by] = [b.x - b.R * 0.45, b.y - b.R * 0.88];
        o += P(
          `M${f(bx)} ${f(by)}C${f(bx - Z * 0.75)} ${f(by - Z * 0.3)} ${f(ax - Z * 0.95)} ${f(ay - Z * 0.8)} ${f(ax - Z * 0.26)} ${f(ay - Z * 0.36)}`,
          line(c.ink, Math.max(1.1, Z * 0.035)),
        );
      }
      // The astronaut, 100 high with the feet at 0 0
      const suit = dark ? c.ink : c.card,
        edge = dark ? c.bg : c.ink,
        e = `stroke="${edge}" stroke-width="${big ? 4 : 6}" stroke-linejoin="round" stroke-linecap="round"`,
        limb = (d: string, th: number) => P(d, line(edge, th + (big ? 8 : 10))) + P(d, line(suit, th));
      o += `<g transform="translate(${f(ax)} ${f(ay)}) rotate(${f(tilt)}) scale(${(Z / 100).toFixed(3)})">${
        // Backpack, legs, arms, body, then the large helmet
        B(-29, -52, 58, 34, `rx="9" fill="${c.two}" ${e}`) +
        limb(done || !big ? 'M-10 -20V-7M10 -20V-7' : 'M-10 -20L-13 -7M10 -20L17 -10', 13) +
        limb(done ? 'M-17 -42L-31 -57M17 -42L30 -36' : 'M-17 -42L-31 -33M17 -42L33 -54', 11) +
        B(-19, -50, 38, 35, `rx="12" fill="${suit}" ${e}`) +
        (big ? B(-8, -36, 16, 10, `rx="3" fill="${c.acc}"`) : '') +
        B(-30, -98, 60, 52, `rx="25" fill="${suit}" ${e}`) +
        B(-20, -87, 42, 31, `rx="14" fill="${dark ? c.bg : c.ink}"`) +
        (big ? P('M-10 -74Q-8 -80 -1 -80.500', line(suit, 4.5)) : '')
      }</g>`;
      break;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${o}</svg>`;
}
function arc(cx: number, cy: number, r: number, a: number, z: number) {
  const p = (d: number) => `${f(cx + r * Math.cos((d * Math.PI) / 180))} ${f(cy + r * Math.sin((d * Math.PI) / 180))}`;
  return `M${p(a)}A${f(r)} ${f(r)} 0 ${z - a > 180 ? 1 : 0} 1 ${p(z)}`;
}
// Looks whose picture has room for words in the middle.
export const middle = (name: string) => ['Stack', 'Dial', 'Track'].includes(name);
