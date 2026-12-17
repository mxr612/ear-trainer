<script setup lang="ts">
import { Play, Eye, RotateCw, ArrowRight } from "@lucide/vue";

/** Card for "listen, then pick" drills (intervals, chords). */
const props = defineProps<{
  drill: DrillView;
  choices: { id: string; label: string; sub?: string }[];
  context: string;
  /** Session streak from the stats. */
  streak: number;
  canStart: boolean;
  /** What kind of question is playing, e.g. "上行音程". */
  tag?: string;
  /** Name of the answer once solved. */
  answerName?: string | null;
  /** Extra detail under the solved answer, e.g. the notes. */
  detail?: string;
  /** Height reserved for the result line, so solving doesn't move the answers. */
  resultClass?: string;
}>();

const phase = computed(() => props.drill.phase.value);
const session = computed(() => {
  const s = props.drill.session;
  return s.total ? `本次 ${s.correct}/${s.total} · 连对 ${props.streak}` : "";
});
</script>

<template>
  <PracticeCard :context="context" :session="session" :live="phase === 'answering'">
    <div class="flex flex-col items-center text-center">
      <slot name="stage"><DrillOrb :drill="drill" :can-start="canStart" /></slot>

      <!-- Result line: only says something once there is a result. -->
      <div class="mt-4 flex flex-col items-center justify-center" :class="resultClass ?? 'min-h-16'">
        <template v-if="phase === 'solved'">
          <div class="text-2xl font-semibold tracking-tight" :class="drill.revealed.value ? 'text-ink' : 'text-good'">{{ answerName }}</div>
          <div v-if="detail" class="num mt-1 text-sm text-muted">{{ detail }}</div>
          <slot name="result" />
        </template>
        <div v-else-if="phase === 'answering' && tag" class="text-sm text-muted">{{ tag }}</div>
        <!-- Answer inputs may teleport an action here while the question is open. -->
        <div v-show="phase === 'answering'" id="drill-pending" class="contents" />
      </div>
    </div>

    <slot name="answers">
    <div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      <ChoiceButton
        v-for="(c, i) in choices"
        :key="c.id"
        :label="c.label"
        :sub="c.sub"
        :hotkey="ANSWER_KEYS[i]"
        :state="drill.stateOf(c.id)"
        :disabled="phase !== 'answering'"
        @click="drill.choose(c.id)"
      />
    </div>
    </slot>

    <template #secondary>
      <button class="btn btn-ghost px-3" :disabled="phase === 'idle'" @click="drill.replay()">
        <RotateCw class="size-4" />重听<span class="kbd ml-1 hidden sm:inline-flex">空格</span>
      </button>
      <button class="btn btn-ghost px-3" :disabled="phase !== 'answering'" @click="drill.reveal()">
        <Eye class="size-4" />看答案
      </button>
    </template>
    <template #primary>
      <NextButton
        :disabled="phase === 'answering' || (phase === 'idle' && !canStart)"
        :countdown="drill.autoPending.value ? AUTO_NEXT_MS : null"
        hotkey="↵"
        @click="drill.next()"
      >
        <template v-if="phase === 'idle'"><Play class="size-4" />开始</template>
        <template v-else>下一题<ArrowRight class="size-4" /></template>
      </NextButton>
    </template>
  </PracticeCard>
</template>
