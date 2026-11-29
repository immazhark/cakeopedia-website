// Frozen Couture Atelier content. Names are working titles until the owner supplies the final cake names; descriptions state only what the photograph shows.
// All photographs and clips are owner-supplied and cleared by the owner (2026-11-29).
export interface Design { id: string; name: string; file: string; pos: string; alt: string; desc: string; w: number }
const d = (id: string, name: string, pos: string, alt: string, desc: string, file = id, w = 1050): Design => ({ id, name, file, pos, alt, desc, w });
export const designs: Design[] = [
  d('blush-gold', 'Blush and gold leaf', '50% 35%', 'Two-tier blush cake with gold leaf and decorative flowers on a gold board', 'A two-tier cake finished with gold leaf and decorative flowers.'),
  d('blush-roses', 'Blush roses', '50% 30%', 'Single-tier cream cake topped with blush roses', 'A single-tier floral design in soft blush tones.'),
  d('tiered-red', 'Tiered with red florals', '50% 40%', 'Tiered white cake with red flowers', 'A tiered cake finished with red flowers.', 'wedding', 787),
  d('red-roses', 'Red roses', '50% 45%', 'Cream cake with a cascade of red roses', 'A cream cake with a cascade of red roses.'),
  d('pink-roses', 'Pink roses', '50% 55%', 'Ribbed cake topped with pink roses', 'A ribbed cake topped with pink roses.'),
  d('fruit-figs', 'Fruit and figs', '50% 45%', 'Celebration cake topped with fruit and figs', 'A celebration cake topped with fruit and figs.', 'fruit'),
  d('mini-cakes', 'Mini cakes', '50% 50%', 'Pink mini cakes in boxes', 'Pink mini cakes, boxed.', 'minis'),
];
export const imageOf = (x: Design, w: 480 | 1050 = 1050) => `/atelier/img/${x.file}${w === 480 ? '-480' : ''}.webp`;
export const srcsetOf = (x: Design) => `${imageOf(x, 480)} 480w, ${imageOf(x)} ${x.w}w`;
export const designById = (id: string) => designs.find((x) => x.id === id);
export const clips = [
  { id: 'minis', title: 'Finishing the minis', note: 'Details added by hand.', src: '/atelier/video/minis-loop.mp4', poster: '/atelier/video/minis-poster.jpg' },
  { id: 'reveal', title: 'A reveal cake', note: 'A cake coming together.', src: '/atelier/video/heorshe-loop.mp4', poster: '/atelier/video/heorshe-poster.jpg' },
] as const;
export const occasions = ['Birthday', 'Anniversary', 'Wedding or engagement', 'Baby or family celebration', 'Religious or cultural celebration', 'Something else', 'Not sure'] as const;
export const SAVED_KEY = 'cka-saved';
export const DRAFT_KEY = 'cka-draft';
export const INSTAGRAM_URL = 'https://www.instagram.com/cakeopedia.austin/';
