// A CI checkout intentionally excludes some owner-controlled legacy assets. Never confuse
// an explicitly incomplete review with full visual acceptance.
export function classifyReviewImages(rows, strict = false) {
  const missingLegacy = [...new Set(rows.filter(r => !r.ready && r.path.startsWith('/media/')).map(r => r.path))].sort();
  const missingRequired = [...new Set(rows.filter(r => !r.ready && (strict || !r.path.startsWith('/media/'))).map(r => r.path))].sort();
  return { missingLegacy, missingRequired, complete: missingLegacy.length === 0 && missingRequired.length === 0 };
}
