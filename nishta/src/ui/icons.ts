// Line icons, drawn on 24 by 24.
const I = {
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9.5l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  pen: 'M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.200 16.200l2.200 2.200M5.600 18.400l2.200-2.200M16.200 7.800l2.200-2.200',
  calendar: 'M5 6h14v14H5zM5 10.500h14M9 3.500V8M15 3.500V8',
  finger:
    'M6 19c1-2 1.500-4 1.500-7a4.500 4.500 0 0 1 9 0c0 3-.3 5.500-1 8M12 12c0 4-.6 6.500-2 9M4 14c.3-.8.4-1.500.4-2.500A7.600 7.600 0 0 1 16 5M18.500 7.500c1 1.500 1.300 3 1.300 4.500 0 1.500 0 3-.3 4.500',
  today: 'M12 7.500V12l3 2M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z',
  month:
    'M3 4h2l2.400 11.200a1 1 0 0 0 1 .8h9.700a1 1 0 0 0 1-.8L21 8H6.200M9 19.200a.8.8 0 1 0 0 1.600.8.8 0 0 0 0-1.600M18 19.200a.8.8 0 1 0 0 1.600.8.8 0 0 0 0-1.600',
  plan: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01',
  stats: 'M5 19.500V13M10 19.500V8M15 19.500v-4.500M20 19.500V5',
  vault: 'M5 11h14v10H5zM8 11V7.500a4 4 0 0 1 8 0V11',
  copy: 'M8.500 8.500h12v12h-12zM15.500 8.500V5a1.500 1.500 0 0 0-1.500-1.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500h3.500',
};
export type IconName = keyof typeof I;
export const icon = (n: IconName, color: string, w = 2) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${I[n]}" fill="none" stroke="${color}" stroke-width="${n === 'plan' ? w * 1.2 : w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
