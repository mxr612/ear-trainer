/** True while a modal (e.g. the settings sheet) is open; page hotkeys are suspended. */
export const modalOpen = ref(false);

/** Register a keydown handler for the lifetime of the component, ignoring form fields, modifier combos and open modals. */
export function useHotkeys(handler: (e: KeyboardEvent) => void) {
  function onKey(e: KeyboardEvent) {
    if (modalOpen.value || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    handler(e);
  }
  onMounted(() => window.addEventListener("keydown", onKey));
  onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
}

/** Keys used to pick answers by position. */
export const ANSWER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];

/**
 * Ignore actions for a short moment after the screen changes state, so a double tap
 * (or a tap that lands just as auto-advance fires) can't act on the new state.
 */
export function useInputGuard(ms = 350) {
  let until = 0;
  return {
    arm: () => (until = performance.now() + ms),
    blocked: () => performance.now() < until,
  };
}
