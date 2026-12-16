import type { ScheduledNote } from "./usePiano";

export interface ChoiceDrillOptions<Q> {
  generate: () => Q;
  /** Used to avoid repeating the same question twice in a row. */
  same: (a: Q, b: Q) => boolean;
  notesOf: (q: Q) => ScheduledNote[];
  /** Id of the correct choice. */
  answerOf: (q: Q) => string;
  stats: ReturnType<typeof useStats>;
  autoNext: () => boolean;
  canStart: () => boolean;
}

/** Shared flow for "listen, then pick the right answer" exercises. */
export function useChoiceDrill<Q>(o: ChoiceDrillOptions<Q>) {
  const { play, preload, status, playing } = usePiano();
  const question = shallowRef<Q | null>(null);
  /** The correct answer once found, or null while still guessing. */
  const solved = ref<string | null>(null);
  const wrongPicks = ref<string[]>([]);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function replay() {
    if (question.value) play(o.notesOf(question.value));
  }

  async function next() {
    if (!o.canStart()) return;
    clearTimeout(timer);
    let q = o.generate();
    for (let i = 0; i < 6 && question.value && o.same(q, question.value); i++) q = o.generate();
    question.value = q;
    solved.value = null;
    wrongPicks.value = [];
    await play(o.notesOf(q));
  }

  function choose(id: string) {
    const q = question.value;
    if (!q || solved.value !== null || wrongPicks.value.includes(id)) return;
    const answer = o.answerOf(q);
    const correct = id === answer;
    const firstTry = wrongPicks.value.length === 0;
    // Only the first attempt counts towards the stats.
    if (firstTry) o.stats.record(answer, correct);
    if (correct) {
      solved.value = id;
      if (o.autoNext() && firstTry) timer = setTimeout(next, 1400);
    } else {
      wrongPicks.value.push(id);
      replay();
    }
  }

  function stateOf(id: string): "idle" | "correct" | "wrong" {
    if (solved.value === id) return "correct";
    if (wrongPicks.value.includes(id)) return "wrong";
    return "idle";
  }

  /** Drop the current question (e.g. after the settings changed and it may no longer be answerable). */
  function reset() {
    clearTimeout(timer);
    question.value = null;
    solved.value = null;
    wrongPicks.value = [];
  }

  onMounted(preload);
  onBeforeUnmount(() => clearTimeout(timer));

  return { question, solved, wrongPicks, next, replay, choose, stateOf, status, playing, reset };
}
