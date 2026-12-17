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

/** Delay before auto-advancing after a correct answer (ms). Shown as a countdown on the next button. */
export const AUTO_NEXT_MS = 1600;

export type DrillPhase = "idle" | "answering" | "solved";

/**
 * Shared flow for "listen, then pick the right answer" exercises.
 *
 * idle ─start→ answering ─correct / reveal→ solved ─next→ answering …
 * "Next" is only possible from `solved`; giving up goes through `reveal`, which counts as wrong.
 * Results are recorded when a question is solved, never while it is still being answered.
 */
export function useChoiceDrill<Q>(o: ChoiceDrillOptions<Q>) {
  const { play, preload, playing } = usePiano();
  const question = shallowRef<Q | null>(null);
  /** The correct answer once solved (answered or revealed), else null. */
  const solved = ref<string | null>(null);
  /** The answer was shown via "看答案" rather than found. */
  const revealed = ref(false);
  const wrongPicks = ref<string[]>([]);
  /** An auto-advance countdown is running. */
  const autoPending = ref(false);
  /** This visit's first-try results. */
  const session = reactive({ total: 0, correct: 0 });
  const guard = useInputGuard();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const phase = computed<DrillPhase>(() => (!question.value ? "idle" : solved.value === null ? "answering" : "solved"));

  function cancelAuto() {
    clearTimeout(timer);
    autoPending.value = false;
  }

  function replay() {
    cancelAuto();
    if (question.value) play(o.notesOf(question.value));
  }

  /** Start, or move on from a solved question. Does nothing while a question is unanswered. */
  async function next() {
    if (phase.value === "answering" || guard.blocked() || !o.canStart()) return;
    cancelAuto();
    guard.arm();
    let q = o.generate();
    for (let i = 0; i < 6 && question.value && o.same(q, question.value); i++) q = o.generate();
    question.value = q;
    solved.value = null;
    revealed.value = false;
    wrongPicks.value = [];
    await play(o.notesOf(q));
  }

  function record(correct: boolean) {
    o.stats.record(o.answerOf(question.value!), correct);
    session.total++;
    if (correct) session.correct++;
  }

  function choose(id: string) {
    if (phase.value !== "answering" || guard.blocked() || wrongPicks.value.includes(id)) return;
    const correct = id === o.answerOf(question.value!);
    if (correct) {
      // Recorded only once the question is over, so nothing on screen hints at the answer
      // while still guessing. Only a right first attempt counts as correct.
      record(wrongPicks.value.length === 0);
      solved.value = id;
      guard.arm();
      if (o.autoNext()) {
        autoPending.value = true;
        timer = setTimeout(() => {
          autoPending.value = false;
          next();
        }, AUTO_NEXT_MS);
      }
    } else {
      wrongPicks.value.push(id);
      replay();
    }
  }

  /** Give up: show the answer. Counts as a wrong first attempt if none was made. */
  function reveal() {
    if (phase.value !== "answering") return;
    record(false);
    solved.value = o.answerOf(question.value!);
    revealed.value = true;
    guard.arm();
    replay();
  }

  function stateOf(id: string): ChoiceState {
    if (solved.value === id) return revealed.value ? "answer" : "correct";
    if (wrongPicks.value.includes(id)) return "wrong";
    return "idle";
  }

  /** Drop the current question (e.g. after the settings changed and it may no longer be answerable). */
  function reset() {
    cancelAuto();
    question.value = null;
    solved.value = null;
    revealed.value = false;
    wrongPicks.value = [];
  }

  onMounted(preload);
  onBeforeUnmount(cancelAuto);

  return { question, phase, solved, revealed, wrongPicks, autoPending, session, next, replay, choose, reveal, stateOf, playing, reset, cancelAuto };
}

export type ChoiceState = "idle" | "correct" | "answer" | "wrong";

/** The parts of a drill the shared card needs, independent of the question type. */
export interface DrillView {
  phase: Readonly<Ref<DrillPhase>>;
  revealed: Readonly<Ref<boolean>>;
  wrongPicks: Readonly<Ref<string[]>>;
  autoPending: Readonly<Ref<boolean>>;
  playing: Readonly<Ref<boolean>>;
  session: { total: number; correct: number };
  next: () => unknown;
  replay: () => void;
  choose: (id: string) => void;
  reveal: () => void;
  stateOf: (id: string) => ChoiceState;
}
