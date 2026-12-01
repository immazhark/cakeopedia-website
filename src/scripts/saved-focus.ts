// Preserve gallery reading order: next remaining card, previous card, or empty-state CTA.
export function nearestSavedId(order: readonly string[], saved: readonly string[], removed: string): string | undefined {
  const remaining = new Set(saved);
  const index = order.indexOf(removed);
  return order.slice(index + 1).find(id => remaining.has(id)) ??
    (index < 0 ? undefined : order.slice(0, index).reverse().find(id => remaining.has(id)));
}
