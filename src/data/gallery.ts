import approved from './gallery-approved.json';

// Owner-published gallery photographs, pulled at build time by scripts/pull-gallery.mjs (empty until the owner publishes some).
export interface GalleryItem { slug: string; cat: 'floral' | 'custom-theme' | 'vintage'; alt: string; w: number; h: number; bg: string }
export const gallery = approved as GalleryItem[];
export const galleryImages: Record<string, { w: number; h: number; widths: number[]; bg: string }> =
  Object.fromEntries(gallery.map((g) => [g.slug, { w: g.w, h: g.h, widths: [480, 800, 1280], bg: g.bg }]));
