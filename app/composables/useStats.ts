export interface StatsState {
  total: number;
  correct: number;
  bestStreak: number;
  /** category -> [correct, total] */
  per: Record<string, [number, number]>;
}

const empty = (): StatsState => ({ total: 0, correct: 0, bestStreak: 0, per: {} });

/** Persistent answer statistics for one exercise, plus a per-session streak. */
export function useStats(key: string) {
  const state = useLocalState<StatsState>(`${key}.stats`, empty());
  const streak = ref(0);
  const { bump } = useActivity();

  function record(category: string, correct: boolean) {
    const s = state.value;
    s.total++;
    const per = (s.per[category] ??= [0, 0]);
    per[1]++;
    if (correct) {
      s.correct++;
      per[0]++;
      streak.value++;
      s.bestStreak = Math.max(s.bestStreak, streak.value);
    } else {
      streak.value = 0;
    }
    bump();
  }

  const accuracy = computed(() => (state.value.total ? Math.round((state.value.correct / state.value.total) * 100) : null));

  function accuracyOf(category: string): number | null {
    const p = state.value.per[category];
    return p && p[1] ? Math.round((p[0] / p[1]) * 100) : null;
  }

  /** Number of recorded answers in a category. */
  function countOf(category: string): number {
    return state.value.per[category]?.[1] ?? 0;
  }

  function reset() {
    state.value = empty();
    streak.value = 0;
  }

  return { state, streak, record, accuracy, accuracyOf, countOf, reset };
}
