<script setup lang="ts">
import { Check } from "@lucide/vue";

/**
 * Answer input for chords drawn as a 12-semitone circle with the root at the top and the
 * play orb in the middle. Tapping points above the root builds the chord as a polygon;
 * it is submitted as soon as it names exactly one enabled chord, or confirmed when a
 * larger chord could still grow from it. Once solved, the answer's shape is drawn with
 * its note names.
 */
const props = defineProps<{
  drill: DrillView;
  canStart: boolean;
  chords: ChordDef[];
  /** The solved chord and the pitch of its root. */
  answer?: { chord: ChordDef; root: number } | null;
}>();

const LABELS: Record<number, string> = { 1: "m2", 2: "M2", 3: "m3", 4: "M3", 5: "P4", 6: "d5", 7: "P5", 8: "A5", 9: "d7", 10: "m7", 11: "M7" };
const SIZE = 300;
const C = SIZE / 2;
const R = 112;

const phase = computed(() => props.drill.phase.value);
const selected = ref<number[]>([]);

const pos = (s: number, r = R) => {
  const a = (s / 12) * 2 * Math.PI;
  return { x: C + r * Math.sin(a), y: C - r * Math.cos(a) };
};

/** Semitones used by any enabled chord: the only points shown as pickable. */
const used = computed(() => new Set(props.chords.flatMap((c) => c.intervals.filter((i) => i > 0))));
const open = computed(() => props.chords.filter((c) => props.drill.stateOf(c.id) !== "wrong"));
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));
const contains = (c: ChordDef, s: number[]) => s.every((x) => c.intervals.includes(x));

const built = computed(() => [0, ...selected.value].sort((a, b) => a - b));
const match = computed(() => props.chords.find((c) => sameSet(c.intervals, built.value)) ?? null);
/** The built chord could still become a larger enabled chord. */
const extendable = computed(() => open.value.some((c) => c.intervals.length > built.value.length && contains(c, built.value)));

function pickable(s: number) {
  if (phase.value !== "answering") return false;
  if (selected.value.includes(s)) return true;
  return open.value.some((c) => contains(c, [...selected.value, s]));
}

function toggle(s: number) {
  if (!pickable(s)) return;
  selected.value = selected.value.includes(s) ? selected.value.filter((x) => x !== s) : [...selected.value, s];
  const m = match.value;
  if (m && props.drill.stateOf(m.id) !== "wrong" && !extendable.value) props.drill.choose(m.id);
}

function confirm() {
  if (match.value && phase.value === "answering") props.drill.choose(match.value.id);
}

// A new question or a wrong answer starts the shape over.
watch([phase, () => props.drill.wrongPicks.value.length], () => (selected.value = []));

/** Shape drawn on the circle: the answer once solved, else what has been built. */
const shape = computed(() => (phase.value === "solved" && props.answer ? props.answer.chord.intervals : built.value));
const polygon = computed(() => shape.value.map((s) => pos(s)).map((p) => `${p.x},${p.y}`).join(" "));
const ruledOut = computed(() => props.chords.filter((c) => props.drill.stateOf(c.id) === "wrong"));
const tone = computed(() => {
  if (phase.value === "solved") return props.drill.revealed.value ? "answer" : "good";
  return match.value && props.drill.stateOf(match.value.id) === "wrong" ? "bad" : "build";
});

const spelled = computed(() => (props.answer ? spellChord(props.answer.root, props.answer.chord.intervals) : []));
function noteAt(s: number) {
  return props.answer ? (spelled.value[props.answer.chord.intervals.indexOf(s)] ?? "") : "";
}

const showConfirm = computed(() => phase.value === "answering" && match.value && extendable.value && props.drill.stateOf(match.value.id) !== "wrong");
</script>

<template>
  <div class="flex w-full flex-col items-center">
    <div class="relative aspect-square w-full max-w-[300px] select-none">
      <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="absolute inset-0 size-full overflow-visible">
        <circle :cx="C" :cy="C" :r="R" fill="none" class="stroke-canvas" stroke-width="10" />
        <polygon
          v-if="shape.length > 1"
          :points="polygon"
          class="transition-all duration-300"
          :class="{
            'fill-accent/10 stroke-accent': tone === 'build',
            'fill-good/15 stroke-good': tone === 'good',
            'fill-good/10 stroke-good/60': tone === 'answer',
            'fill-bad/10 stroke-bad': tone === 'bad',
          }"
          stroke-width="2.5"
          stroke-linejoin="round"
        />
        <!-- Semitone ticks on the ring -->
        <circle v-for="s in 12" :key="`t${s}`" :cx="pos(s - 1).x" :cy="pos(s - 1).y" r="3" class="fill-line-strong" />
      </svg>

      <!-- Root, fixed at the top -->
      <div
        class="absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink text-[11px] font-semibold text-canvas"
        :style="{ left: `${(pos(0).x / SIZE) * 100}%`, top: `${(pos(0).y / SIZE) * 100}%` }"
      >
        {{ phase === "solved" ? noteAt(0) : "根" }}
      </div>

      <!-- Pickable chord tones -->
      <template v-for="s in 11" :key="s">
        <button
          v-if="used.has(s)"
          type="button"
          class="point num absolute grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-semibold transition-colors disabled:cursor-default"
          :class="
            phase === 'solved'
              ? answer?.chord.intervals.includes(s)
                ? drill.revealed.value ? 'bg-good-soft text-good' : 'bg-good text-good-ink'
                : 'bg-canvas text-muted/40'
              : selected.includes(s)
                ? 'bg-accent text-accent-ink'
                : pickable(s)
                  ? 'bg-canvas text-ink hover:bg-accent-soft hover:text-accent'
                  : 'bg-canvas text-muted/40'
          "
          :style="{ left: `${(pos(s).x / SIZE) * 100}%`, top: `${(pos(s).y / SIZE) * 100}%` }"
          :disabled="!pickable(s)"
          :aria-pressed="selected.includes(s)"
          :title="INTERVALS.find((i) => i.semitones === s)?.name"
          @click="toggle(s)"
        >
          {{ phase === "solved" && answer?.chord.intervals.includes(s) ? noteAt(s) : LABELS[s] }}
        </button>
      </template>

      <div class="pointer-events-none absolute inset-0 grid place-items-center">
        <DrillOrb class="pointer-events-auto" :drill="drill" :can-start="canStart" :size="104" />
      </div>
    </div>

    <!-- Only needed when the built chord could still grow into a seventh chord; shown in the drill's result line. -->
    <Teleport defer to="#drill-pending">
      <Transition name="fade" mode="out-in">
        <button v-if="showConfirm" class="btn btn-primary h-10" @click="confirm">
          <Check class="size-4" />{{ match!.name }}
        </button>
        <div v-else-if="ruledOut.length" class="flex flex-wrap justify-center gap-x-3 text-sm text-bad">
          <span v-for="c in ruledOut" :key="c.id" class="line-through">{{ c.name }}</span>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
