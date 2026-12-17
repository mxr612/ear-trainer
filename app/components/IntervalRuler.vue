<script setup lang="ts">
/**
 * Answer input for intervals drawn as a semitone ruler (0–12). Enabled intervals are
 * pickable ticks; hovering previews the distance, and once solved the bar fills to the
 * answer with the two notes at its ends, so every answer also shows how far apart they are.
 */
const props = defineProps<{
  enabled: number[];
  phase: DrillPhase;
  stateOf: (id: string) => ChoiceState;
  /** Lower and upper note names, shown at the ends once solved. */
  low?: string;
  high?: string;
  /** Correct number of semitones once solved. */
  answer?: number | null;
}>();
const emit = defineEmits<{ choose: [id: string] }>();

const STEPS = Array.from({ length: 13 }, (_, i) => i);
const byStep = new Map(INTERVALS.map((i) => [i.semitones, i]));
const hover = ref<number | null>(null);

/** Bar runs between the centres of the first and last of 13 equal columns. */
const EDGE = 100 / 26;
const x = (s: number) => EDGE + (s / 12) * (100 - 2 * EDGE);

const fill = computed(() => {
  if (props.phase === "solved" && props.answer != null) return { to: props.answer, tone: "solved" };
  if (props.phase === "answering" && hover.value !== null) return { to: hover.value, tone: "preview" };
  return null;
});

function pickable(s: number) {
  return props.phase === "answering" && props.enabled.includes(s) && props.stateOf(String(s)) !== "wrong";
}
</script>

<template>
  <div class="select-none" @pointerleave="hover = null">
    <!-- Note names at the ends of the answer -->
    <div class="relative h-5 text-xs font-medium">
      <template v-if="phase === 'solved' && answer != null">
        <span class="num absolute -translate-x-1/2" :style="{ left: `${x(0)}%` }">{{ low }}</span>
        <span class="num absolute -translate-x-1/2 text-good" :style="{ left: `${x(answer)}%` }">{{ high }}</span>
      </template>
    </div>

    <!-- Track, fill and ticks -->
    <div class="relative mt-1 h-5">
      <div class="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-canvas" :style="{ left: `${x(0)}%`, right: `${EDGE}%` }" />
      <div
        v-if="fill"
        class="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full transition-[width] duration-300 ease-out"
        :class="fill.tone === 'solved' ? 'bg-good' : 'bg-accent/35'"
        :style="{ left: `${x(0)}%`, width: `${x(fill.to) - x(0)}%` }"
      />
      <span
        v-for="s in STEPS"
        :key="s"
        class="absolute top-1/2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        :class="[s % 12 === 0 ? 'h-5 bg-ink' : s === 7 || s === 5 ? 'h-4 bg-muted' : 'h-3 bg-line-strong']"
        :style="{ left: `${x(s)}%` }"
      />
    </div>

    <!-- Pickable labels, one column per semitone -->
    <div class="mt-2 grid grid-cols-13">
      <div v-for="s in STEPS" :key="s" class="flex justify-center">
        <button
          v-if="byStep.get(s) && enabled.includes(s)"
          type="button"
          class="tick num flex h-11 w-full max-w-20 flex-col items-center justify-center rounded-xl text-xs transition-colors disabled:cursor-not-allowed"
          :class="`tick-${stateOf(String(s))}`"
          :disabled="!pickable(s)"
          :title="byStep.get(s)!.name"
          @pointerenter="pickable(s) && (hover = s)"
          @click="emit('choose', String(s))"
        >
          <span class="font-semibold sm:hidden">{{ byStep.get(s)!.short }}</span>
          <span class="hidden font-medium sm:inline" :class="stateOf(String(s)) === 'wrong' && 'line-through'">{{ byStep.get(s)!.name }}</span>
          <span class="text-[10px] opacity-60">{{ s }}</span>
        </button>
        <span v-else class="num pt-3 text-[10px] text-muted/50">{{ s }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tick-idle { background: var(--canvas); }
.tick-idle:not(:disabled):hover { background: var(--accent-soft); color: var(--accent); }
.tick-idle:disabled { opacity: 0.55; }
.tick-correct { background: var(--good); color: var(--good-ink); }
.tick-answer { background: var(--good-soft); color: var(--good); }
.tick-wrong { background: var(--bad-soft); color: var(--bad); }
</style>
