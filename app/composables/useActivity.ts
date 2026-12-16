function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Daily practice counts, used for the home page heatmap. */
export function useActivity() {
  const state = useLocalState("activity", { days: {} as Record<string, number> });

  function bump(n = 1) {
    const k = dayKey(new Date());
    state.value.days[k] = (state.value.days[k] ?? 0) + n;
  }

  const today = computed(() => state.value.days[dayKey(new Date())] ?? 0);

  /** Consecutive days with practice, ending today (or yesterday if not yet practised today). */
  const dayStreak = computed(() => {
    const d = new Date();
    if (!state.value.days[dayKey(d)]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (state.value.days[dayKey(d)]) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  });

  const total = computed(() => Object.values(state.value.days).reduce((a, b) => a + b, 0));

  return { days: computed(() => state.value.days), bump, today, dayStreak, total, dayKey };
}
