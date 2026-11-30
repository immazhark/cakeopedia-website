// A CI checkout intentionally excludes some owner-controlled legacy assets. Never confuse
// an explicitly incomplete review with full visual acceptance.
export function classifyReviewImages(rows, strict = false) {
  const missingLegacy = [...new Set(rows.filter(r => !r.ready && r.path.startsWith('/media/')).map(r => r.path))].sort();
  const missingRequired = [...new Set(rows.filter(r => !r.ready && (strict || !r.path.startsWith('/media/'))).map(r => r.path))].sort();
  return { missingLegacy, missingRequired, complete: missingLegacy.length === 0 && missingRequired.length === 0 };
}

// Keep capture coverage and completion accounting on the same source of truth.
export function reviewCapturePlan() {
  const core = [[320,568],[390,844],[1440,900]];
  const pages = ['/','/collections/','/menu/','/enquiry/','/size-guide/','/cake-care/','/how-it-works/'];
  const extra = [[360,800],[375,812],[412,915],[430,932],[768,1024]];
  const cases = (viewports, routes) => viewports.flatMap(([width,height]) => routes.map(path => ({
    width, height, path, mode: path === '/enquiry/' ? 'dev' : 'preview',
    name: `${width}x${height}-${path === '/' ? 'home' : path.replaceAll('/','')}`,
  })));
  const closed = core.map(([width,height]) => ({ width, height, path: '/enquiry/', mode: 'preview', name: `${width}x${height}-enquiry-closed` }));
  return [...cases(core,pages), ...cases(extra,['/','/menu/']), ...closed];
}

export function isCompleteReview(plan, cases) {
  const expected = new Set(plan.map(c => c.name));
  if (!expected.size || expected.size !== plan.length || cases.length !== expected.size) return false;
  for (const c of cases) {
    if (c.media?.complete !== true || !expected.delete(c.name)) return false;
  }
  return expected.size === 0;
}
