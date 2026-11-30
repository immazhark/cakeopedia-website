import { REFERENCE } from '../worker/erase.ts';

// The erasure ledger as a small text file: one line per erased enquiry, "reference<TAB>erased_at<TAB>source". References are not personal data. The file is
// append-only in spirit: merging keeps every reference ever seen and the EARLIEST time, so a restore from an old backup can still re-apply every later erasure.
export interface LedgerEntry { reference: string; at: number; source: 'owner' | 'retention' | 'backfill' }
const SOURCES = new Set(['owner', 'retention', 'backfill']);

export function parseLedger(text: string): Map<string, LedgerEntry> {
  const out = new Map<string, LedgerEntry>();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const fields = line.split('\t');
    const [reference, at, source] = fields;
    if (fields.length !== 3 || !reference || !REFERENCE.test(reference) || !/^\d{1,16}$/.test(at ?? '') || !Number.isSafeInteger(Number(at)) || !SOURCES.has(source ?? '')) throw new Error('The erasure ledger has a malformed line; nothing was applied.');
    const earlier = out.get(reference);
    if (!earlier || Number(at) < earlier.at) out.set(reference, { reference, at: Number(at), source: source as LedgerEntry['source'] });
  }
  return out;
}
export function mergeLedgers(...ledgers: Map<string, LedgerEntry>[]): Map<string, LedgerEntry> {
  const out = new Map<string, LedgerEntry>();
  for (const l of ledgers) for (const e of l.values()) { const have = out.get(e.reference); if (!have || e.at < have.at) out.set(e.reference, e); }
  return out;
}
export const formatLedger = (l: Map<string, LedgerEntry>) => '# Cakeopedia erasure ledger: reference, erased_at (ms), source. References only, no personal data.\n' +
  [...l.values()].sort((a, b) => a.at - b.at || (a.reference < b.reference ? -1 : 1)).map((e) => `${e.reference}\t${e.at}\t${e.source}`).join('\n') + '\n';


/** A truncated provider response must never replace the durable erasure ledger. */
export function readLedgerInventory(readPage: (after: string, limit: number) => string, pageSize = 1000, maxPages = 1000): Map<string, LedgerEntry> {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || !Number.isSafeInteger(maxPages) || maxPages < 1) throw new Error('Invalid ledger bounds.');
  const out = new Map<string, LedgerEntry>();
  let cursor = '';
  for (let page = 0; page < maxPages; page++) {
    const stdout = readPage(cursor,pageSize), start = stdout.indexOf('[');
    if (start < 0) throw new Error('Missing ledger response.');
    const sets = JSON.parse(stdout.slice(start)) as {success?: unknown;results?: unknown}[];
    if (!Array.isArray(sets) || sets.length !== 1 || sets[0]?.success !== true || !Array.isArray(sets[0].results)) throw new Error('Invalid ledger provider response.');
    const rows = sets[0].results as {r?: unknown;t?: unknown;s?: unknown}[];
    if (rows.length > pageSize) throw new Error('Unexpected ledger page size.');
    for (const row of rows) {
      if (!row || typeof row.r !== 'string' || !REFERENCE.test(row.r) || row.r <= cursor || typeof row.t !== 'number' || !Number.isSafeInteger(row.t) || row.t < 0 || typeof row.s !== 'string' || !SOURCES.has(row.s)) throw new Error('Invalid or non-progressing ledger inventory.');
      cursor = row.r;
      out.set(cursor,{reference:cursor,at:row.t,source:row.s as LedgerEntry['source']});
    }
    if (rows.length < pageSize) return out;
  }
  throw new Error('Ledger inventory incomplete: page limit reached.');
}
