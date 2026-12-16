/** A ref that is persisted to localStorage as JSON. */
export function useLocalState<T extends object>(key: string, initial: T) {
  const state = ref(initial) as Ref<T>;
  if (import.meta.client) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) state.value = { ...initial, ...JSON.parse(raw) };
    } catch { /* ignore corrupted data */ }
    watch(state, (v) => localStorage.setItem(key, JSON.stringify(v)), { deep: true });
  }
  return state;
}
