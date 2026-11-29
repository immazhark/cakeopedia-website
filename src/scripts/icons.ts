// Glyphs for controls built at runtime (same drawings as components/Icon.astro).
const svg = (p: string, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
export const icons = {
  play: svg('<path d="M7 5l12 7-12 7z"/>'), pause: svg('<path d="M8 5v14M16 5v14"/>'),
  warn: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>', 18), close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 18),
};
