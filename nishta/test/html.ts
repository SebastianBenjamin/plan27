// Draws a widget as HTML, for the design page. Text is escaped because names are typed by people.
import { Node, Style, Tap } from '../src/widgets/node';
const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
  px = (n?: number | 'fill') => (n === 'fill' ? '100%' : n + 'px');
const place = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' };
function css(s: Style = {}): string {
  const o: string[] = [];
  if (s.w !== undefined) o.push(`width:${px(s.w)}`);
  if (s.h !== undefined) o.push(`height:${px(s.h)}`);
  if (s.flex) o.push(`flex:${s.flex} 1 0`);
  if (s.bg) o.push(`background:${s.bg}`);
  if (s.r) o.push(`border-radius:${s.r}px`);
  if (s.border) o.push(`border:1.5px solid ${s.border}`);
  if (s.mt) o.push(`margin-top:${s.mt}px`);
  if (s.gap) o.push(`gap:${s.gap}px`);
  if (s.align) o.push(`align-items:${place[s.align]}`);
  if (s.justify) o.push(`justify-content:${place[s.justify]}`);
  const y = s.py ?? s.p ?? 0,
    x = s.px ?? s.p ?? 0;
  o.push(`padding:${s.pt ?? y}px ${s.pr ?? x}px ${s.pb ?? y}px ${s.pl ?? x}px`);
  return o.join(';');
}
const act = (t?: Tap, label?: string) =>
  t ? ` data-tap="${esc(JSON.stringify(t))}" role="button" tabindex="0"${label ? ` aria-label="${esc(label)}"` : ''}` : '';
export function html(n: Node): string {
  if (n.k === 'text')
    return `<span class="t"${act(n.tap)} style="font-size:${n.size}px;color:${n.color};${n.big ? 'font-family:var(--big);' : ''}font-weight:${n.bold ? 700 : 400};text-align:${n.align ?? 'left'};display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${n.lines ?? 1};${css(n.s)}">${esc(n.t)}</span>`;
  if (n.k === 'svg')
    return `<span class="g" aria-hidden="true" style="width:${n.w}px;height:${n.h}px">${n.svg.replace(/id="g"/, `id="g${++uid}"`).replace(/url\(#g\)/, `url(#g${uid})`)}</span>`;
  return `<div class="${n.k}"${act(n.tap, n.label)} style="${css(n.s)}">${n.c.map(c => html(c)).join('')}</div>`;
}
let uid = 0;
