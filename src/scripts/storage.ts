// Browser storage is a convenience only. Everything is try/catch'd, falls back to memory, and never holds personal data.
export interface Store { get(key: string): string | null; set(key: string, value: string): void; del(key: string): void }
export function createStore(backing?: () => Storage): Store {
  const mem = new Map<string, string>();
  const area = () => { try { return backing ? backing() : localStorage; } catch { return null; } };
  return {
    get(key) { try { const v = area()?.getItem(key); if (v != null) return v; } catch { /* blocked */ } return mem.get(key) ?? null; },
    set(key, value) { mem.set(key, value); try { area()?.setItem(key, value); } catch { /* blocked: memory copy remains */ } },
    del(key) { mem.delete(key); try { area()?.removeItem(key); } catch { /* blocked */ } },
  };
}
/** cka-saved: an array of design ids. Anything malformed or unknown is dropped, duplicates removed. */
export function parseSaved(raw: string | null, known: (id: string) => boolean): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && known(x)))] : [];
  } catch { return []; }
}
