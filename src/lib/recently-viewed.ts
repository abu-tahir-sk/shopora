const STORAGE_KEY = "shopora-recently-viewed";
const MAX_RECENT_ITEMS = 8;
export const RECENTLY_VIEWED_EVENT = "shopora:recently-viewed";

export function getRecentlyViewedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [];
  }
}

export function addRecentlyViewedId(productId: string): string[] {
  if (typeof window === "undefined" || !productId) return [];
  const current = getRecentlyViewedIds();
  const next = [productId, ...current.filter((id) => id !== productId)].slice(0, MAX_RECENT_ITEMS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(RECENTLY_VIEWED_EVENT, { detail: { ids: next } }));
  } catch {
    // Storage may be unavailable (private mode / quota) — fail silently.
  }
  return next;
}

export function clearRecentlyViewed(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(RECENTLY_VIEWED_EVENT, { detail: { ids: [] } }));
  } catch {
    // ignore
  }
}
