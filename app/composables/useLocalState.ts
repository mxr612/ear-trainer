const cache = new Map<string, Ref<unknown>>();

/**
 * A ref persisted to localStorage as JSON. Every caller using the same key
 * shares one ref, so separate components never overwrite each other's data.
 */
export function useLocalState<T extends object>(key: string, initial: T): Ref<T> {
  const existing = cache.get(key);
  if (existing) return existing as Ref<T>;

  const state = ref(initial) as Ref<T>;
  if (import.meta.client) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) state.value = { ...initial, ...JSON.parse(raw) };
    } catch { /* ignore corrupted data */ }
    watch(state, (v) => localStorage.setItem(key, JSON.stringify(v)), { deep: true });
  }
  cache.set(key, state as Ref<unknown>);
  return state;
}
