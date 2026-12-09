import type { Catalogue } from './catalogue.ts';
import { configs, label } from './serving.ts';
import { TIERED_LABELS } from './pricing.ts';
import { fulfilment, ingredientScope, ingredientStatements, paymentTerms } from './business.ts';

// Customer questions answered only from owner-confirmed facts. Prices come from the catalogue so the FAQ can never contradict the menu.
// Deliberately absent until confirmed: delivery boundaries and fees, cancellation wording, allergen and storage advice (docs/owner-confirmations.md).
const usd = (c: number) => '$' + (c % 100 === 0 ? c / 100 : (c / 100).toFixed(2));
export interface Faq { id: string; q: string; a: string }

// Shared guidance is truthful in both closed and open builds; the live form remains separately gated.
export const inspirationGuidance = 'When online enquiries are open, you can add up to three pictures from anywhere, plus a note describing what you like. If the form is closed, please message Cakeopedia on Instagram.';

export function buildFaq(cat: Catalogue): Faq[] {
  const sizes = Object.keys(cat.baseCents).sort((a, b) => Number(a) - Number(b));
  const cheapest = sizes.map((d) => `${d}-inch ${usd(cat.baseCents[d]!)}`).join(', ');
  const t = cat.tieredCents;
  const tiers = `${TIERED_LABELS['8+6']} ${usd(t['8+6'])}, ${TIERED_LABELS['7+5']} ${usd(t['7+5'])}, ${TIERED_LABELS['6+4']} ${usd(t['6+4'])}, three-tier cake from ${usd(t.three)}`;
  const singles = configs.filter((c) => c.kind === 'single').map((c) => `${label(c)}: about ${c.servings}`).join('; ');
  return [
    { id: 'price', q: 'How much does a custom cake cost?', a: `Custom cakes start at ${cheapest} for a single-tier, four-layer cake. Specialty flavours (Rasmalai and Lemon Blueberry) are available for an additional $15 on the applicable cake price. Tiered cakes: ${tiers}. The final price depends on size, flavour, design and add-ons, and you receive a personal quotation before anything is confirmed.` },
    { id: 'servings', q: 'How many people does a cake serve?', a: `For single-tier, four-layer cakes: ${singles}. Tiered cakes serve more; the size guide helps you choose from your guest count.` },
    { id: 'celebration', q: 'What is a Celebration Cake?', a: `A smaller six-inch, two-layer cake for ${usd(cat.celebrationCents)}, serving about 8 to 10, round or heart-shaped. You choose a colour, pearl sprinkles and a personalised message or coin topper. Flavours: ${cat.celebrationFlavours.filter((f) => !cat.pausedCelebrationFlavours.includes(f)).join(', ')}. There is no fondant work.` },
    { id: 'notice', q: 'How far ahead should I order?', a: fulfilment.notice },
    { id: 'reply', q: 'How quickly do you reply?', a: `${fulfilment.reply} Sending an enquiry does not reserve a date.` },
    { id: 'pickup', q: 'When can I pick up my cake?', a: fulfilment.pickup },
    { id: 'delivery', q: 'Do you deliver?', a: fulfilment.delivery },
    { id: 'payment', q: 'How do deposits and payment work?', a: `${paymentTerms.slice(0, 3).join(' ')} An enquiry does not reserve a date; your order is confirmed once the quotation is agreed and the advance payment is received.` },
    { id: 'brownies', q: 'What do brownies cost?', a: `A box of nine brownies is ${usd(cat.brownieBoxCents)} and the Fudge Delight Brownie Slab is ${usd(cat.brownieSlabCents)}. A topping (Nutella, Lotus Biscoff or chocolate ganache) adds ${usd(cat.brownieToppingCents)} per box or slab, not per brownie. Unusual quantities are reviewed individually.` },
    { id: 'cupcakes', q: 'What do cupcakes cost?', a: `Cupcakes are ${usd(cat.cupcakeDozenCents)} per dozen. The minimum order is one dozen, and all the cupcakes in a dozen are the same flavour. Different dozens can have different flavours. There is no extra charge for toppings or fillings.` },
    { id: 'inspiration', q: 'Can I share inspiration pictures?', a: `${inspirationGuidance} Pictures uploaded through our enquiry form are stored privately and used only to discuss your order. A picture inspires a conversation; it is not a promise of an exact copy.` },
    { id: 'ingredients', q: 'What ingredients do you use?', a: `${ingredientStatements.join(' ')} ${ingredientScope}` },
  ];
}

/** Plain text of every answer, for tests and for guarding against unapproved claims. */
export const faqText = (items: Faq[]) => items.map((i) => `${i.q} ${i.a}`).join('\n');
