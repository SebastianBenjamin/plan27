// The progress picture of each look, as SVG text. The app and the Android widgets draw the same one.
import type { Colors } from './looks';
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
        lit = c.bg < '#8' ? c.acc : c.ink,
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
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${o}</svg>`;
}
function arc(cx: number, cy: number, r: number, a: number, z: number) {
  const p = (d: number) => `${f(cx + r * Math.cos((d * Math.PI) / 180))} ${f(cy + r * Math.sin((d * Math.PI) / 180))}`;
  return `M${p(a)}A${f(r)} ${f(r)} 0 ${z - a > 180 ? 1 : 0} 1 ${p(z)}`;
}
// Looks whose picture has room for words in the middle.
export const middle = (name: string) => ['Stack', 'Dial', 'Track'].includes(name);
