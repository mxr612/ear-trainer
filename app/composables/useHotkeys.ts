/** Register a keydown handler for the lifetime of the component, ignoring form fields and modifier combos. */
export function useHotkeys(handler: (e: KeyboardEvent) => void) {
  function onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    handler(e);
  }
  onMounted(() => window.addEventListener("keydown", onKey));
  onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
}

/** Keys used to pick answers by position. */
export const ANSWER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];
