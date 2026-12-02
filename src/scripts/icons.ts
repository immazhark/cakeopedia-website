// One lightweight outline family for static Astro controls and runtime-generated controls.
export const glyphs = {
  "home": "<path d=\"M3.5 10.5 12 3l8.5 7.5v9a1 1 0 0 1-1 1h-4.75v-6a.75.75 0 0 0-.75-.75h-4a.75.75 0 0 0-.75.75v6H4.5a1 1 0 0 1-1-1Z\"/>",
  "grid": "<rect x=\"3.5\" y=\"6.5\" width=\"15\" height=\"14\" rx=\"2\"/><path d=\"M7 3.5h12.5a1 1 0 0 1 1 1V17\"/><circle cx=\"8.5\" cy=\"11\" r=\"1.2\"/><path d=\"m4 18 5-4 3 2.5 2.5-3 3.5 4.5\"/>",
  "enquiry": "<path d=\"M6.5 4.5h11A3.5 3.5 0 0 1 21 8v7a3.5 3.5 0 0 1-3.5 3.5h-6L6 21v-2.55A3.5 3.5 0 0 1 3 15V8a3.5 3.5 0 0 1 3.5-3.5Z\"/><path d=\"M7.5 9.5h9M7.5 13h6\"/>",
  "heart": "<path d=\"M20.4 8.5c0 3.7-4.6 7.7-8.4 11.1C8.2 16.2 3.6 12.2 3.6 8.5a4.5 4.5 0 0 1 8.4-2.2 4.5 4.5 0 0 1 8.4 2.2Z\"/>",
  "pin": "<path d=\"M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.3\"/>",
  "clock": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/>",
  "calendar": "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"2.5\"/><path d=\"M3.5 10h17M8 3.5v3M16 3.5v3\"/>",
  "play": "<path d=\"M8 5.5v13l11-6.5Z\"/>",
  "pause": "<path d=\"M8.5 5.5v13M15.5 5.5v13\"/>",
  "menu": "<path d=\"M4.5 8.5h15M4.5 15.5h15\"/>",
  "close": "<path d=\"m6.5 6.5 11 11m0-11-11 11\"/>",
  "back": "<path d=\"m14.5 5.5-6.5 6.5 6.5 6.5\"/>",
  "next": "<path d=\"m9.5 5.5 6.5 6.5-6.5 6.5\"/>",
  "up": "<path d=\"m5.5 14.5 6.5-6.5 6.5 6.5\"/>",
  "plus": "<path d=\"M12 5.5v13M5.5 12h13\"/>",
  "minus": "<path d=\"M5.5 12h13\"/>",
  "check": "<path d=\"m5.5 12 4.3 4.5L19 7.5\"/>",
  "img": "<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"2\"/><circle cx=\"8.5\" cy=\"9.5\" r=\"1.3\"/><path d=\"m4 17.5 5-4.5 3.2 3 3-3.5 4.8 5\"/>",
  "instagram": "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M17.2 6.8h.01\"/>",
  "ext": "<path d=\"M7 17 17 7M9 7h8v8\"/>",
  "warn": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5v5.3M12 16.2h.01\"/>",
  "design": "<path d=\"M6.5 4.5h11A3.5 3.5 0 0 1 21 8v7a3.5 3.5 0 0 1-3.5 3.5h-6L6 21v-2.55A3.5 3.5 0 0 1 3 15V8a3.5 3.5 0 0 1 3.5-3.5Z\"/><path d=\"M7.5 9.5h9M7.5 13h6\"/>"
} as const;
export type IconName = keyof typeof glyphs;
export const iconStroke = '1.65';
export function iconPath(name: string): string {
  if (!Object.hasOwn(glyphs, name)) throw new Error('Unknown Cakeopedia icon: ' + name);
  return glyphs[name as IconName];
}
const svg = (name: IconName, size = 22) => `<svg data-icon="${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${iconStroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${iconPath(name)}</svg>`;
export const icons = {play:svg('play'),pause:svg('pause'),warn:svg('warn',18),close:svg('close',18)};
