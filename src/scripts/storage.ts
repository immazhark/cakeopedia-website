// Browser storage is a convenience only. Everything is try/catch'd, falls back to memory, and never holds personal data.
export interface Store { get(key: string): string | null; set(key: string, value: string): boolean; del(key: string): void }
export function createStore(backing?: () => Storage): Store {
  const mem = new Map<string, string | null>(), pending = new Set<string>();
  const area = () => { try { return backing ? backing() : localStorage; } catch { return null; } };
  return {
    get(key) {
      if (pending.has(key)) return mem.get(key) ?? null;
      try { const storage = area(); if (storage) { const v = storage.getItem(key); mem.set(key, v); return v; } } catch { /* blocked */ }
      return mem.get(key) ?? null;
    },
    set(key, value) {
      mem.set(key, value); pending.add(key);
      try { const storage = area(); if (storage) { storage.setItem(key, value); pending.delete(key); return true; } } catch { /* blocked: memory copy remains */ }
      return false;
    },
    del(key) {
      mem.set(key, null); pending.add(key);
      try { const storage = area(); if (storage) { storage.removeItem(key); pending.delete(key); } } catch { /* blocked: memory tombstone remains */ }
    },
  };
}
/** cka-saved: an array of design ids. Anything malformed or unknown is dropped, duplicates removed. */
export function parseSaved(raw: string | null, known: (id: string) => boolean): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && known(x)))] : [];
  } catch { return []; }
}
