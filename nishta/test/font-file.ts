import files from '../fonts.json';
import type { Look } from '../src/theme/looks';
const at = (name: string) => files.find(f => f.endsWith(`/${name}.ttf`)) ?? '';
export const fontFile = (l: Look) => ({ text: at(l.font.regular), bold: at(l.font.bold), big: at(l.big ?? l.font.bold) });
