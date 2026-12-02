import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { defaultCatalogue } from '../src/data/catalogue.ts';
import { fulfilment, pending } from '../src/data/business.ts';
import { buildFaq, faqText } from '../src/data/faq.ts';

test('confirmed fulfilment arrangements are published, qualified and never promised', () => {
  const text = faqText(buildFaq(defaultCatalogue));
  assert.match(text, /same or next weekday/);
  assert.match(text, /Two weeks’ notice is recommended/);
  assert.match(text, /Tech Ridge area in North Austin, 11 AM–4 PM[\s\S]*30-minute pickup window[\s\S]*running late/);
  assert.match(text, /extra charge[\s\S]*depends on your location[\s\S]*generally on weekends/);
  assert.doesNotMatch(text, /guarantee|always|within \d+ hours|refund|delivery area/i);
  assert.ok(Object.values(fulfilment).every((s) => !/\b\d{3,5}\b/.test(s.replace(/11 AM|4 PM|30-minute/g, ''))), 'no ZIP codes, addresses or phone numbers in public arrangements');
});

test('the open-items list holds only genuine remaining decisions, not what the owner already answered', () => {
  const list = pending.join(' ');
  assert.doesNotMatch(list, /pickup days|weekend availability|lead time/i);
  assert.match(list, /ZIP codes/);
  assert.match(list, /allergen/i);
});

test('the canonical owner register exists, uses the four statuses and points the old questionnaire at itself', () => {
  const reg = readFileSync(new URL('../docs/owner-confirmations.md', import.meta.url), 'utf8');
  for (const s of ['CONFIRMED', 'PARTIAL', 'AWAITING FINAL ACCEPTANCE', 'UNANSWERED']) assert.ok(reg.includes(s), s);
  assert.match(reg, /same or next weekday/);
  assert.match(readFileSync(new URL('../docs/owner-questionnaire.md', import.meta.url), 'utf8'), /owner-confirmations\.md/);
  for (const f of ['AGENTS.md', 'CLAUDE.md']) assert.match(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /owner-confirmations\.md/, f);
});
