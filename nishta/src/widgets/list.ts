// The home screen widgets. The app config, the drawing code and the Widgets page all read the same list.
import list from './list.json';
export type WidgetId = 'Now' | 'NextUp' | 'WholeDay' | 'DayRing' | 'QuickAdd' | 'RunningOut' | 'CalDay' | 'CalWeek' | 'CalMonth';
export const WIDGETS = list as { id: WidgetId; name: string; about: string; size: [number, number]; least: [number, number] }[];
