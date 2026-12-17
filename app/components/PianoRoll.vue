<script setup lang="ts">
/**
 * Dictation input: one row per semitone of the melody range (low at the bottom)
 * against time in eighth-note columns with beat and bar lines. Drag along a row to draw a
 * note as long as you hear it; tap a note to remove it. After checking, the drawn notes are
 * coloured and the missed answer notes are outlined.
 */
const props = defineProps<{
  keyDef: KeyDef;
  /** Lowest and highest pitch rows. */
  low: number;
  high: number;
  /** Number of eighth-note columns. */
  cols: number;
  barBeats: number;
  notes: RollNote[];
  disabled?: boolean;
  /** After checking: per drawn note whether it is right, and the answer notes that were missed. */
  result?: { good: boolean[]; missed: RollNote[] } | null;
}>();
const emit = defineEmits<{ add: [note: RollNote]; remove: [index: number]; sound: [midi: number] }>();

const COL_MIN_PX = 18;

const count = computed(() => props.high - props.low + 1);
/** Rows get slimmer for wide ranges so the roll stays within a screen. */
const ROW_PX = computed(() => (count.value > 16 ? 16 : 20));
const rows = computed(() =>
  Array.from({ length: count.value }, (_, i) => {
    const midi = props.high - i;
    const diatonic = scaleDegree(midi, props.keyDef) >= 0;
    const tonic = mod(midi - props.keyDef.tonicPc, 12) === 0;
    return { midi, diatonic, tonic, label: diatonic ? solfegeOf(midi, props.keyDef) : "", octave: tonic ? noteName(midi, props.keyDef) : "" };
  }),
);

const grid = ref<HTMLDivElement>();
const draft = ref<RollNote | null>(null);

function cell(e: PointerEvent) {
  const r = grid.value!.getBoundingClientRect();
  const col = Math.min(props.cols - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * props.cols)));
  const n = count.value;
  const midi = props.high - Math.min(n - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * n)));
  return { col, midi };
}

function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return;
  const { col, midi } = cell(e);
  grid.value!.setPointerCapture(e.pointerId);
  draft.value = { midi, start: col, end: col + 1 };
  emit("sound", midi);
}

function move(e: PointerEvent) {
  if (!draft.value) return;
  const { col } = cell(e);
  draft.value = { ...draft.value, end: Math.max(draft.value.start + 1, col + 1) };
}

function up() {
  if (draft.value) emit("add", draft.value);
  draft.value = null;
}

const box = (n: RollNote) => ({
  left: `${(n.start / props.cols) * 100}%`,
  width: `${((n.end - n.start) / props.cols) * 100}%`,
  bottom: `${((n.midi - props.low) / count.value) * 100}%`,
  height: `${100 / count.value}%`,
});

/** Vertical lines: bars strongest, beats lighter, eighths faint. */
const lines = computed(() =>
  Array.from({ length: props.cols - 1 }, (_, i) => {
    const c = i + 1;
    const kind = c % (props.barBeats * 2) === 0 ? "bar" : c % 2 === 0 ? "beat" : "eighth";
    return { left: `${(c / props.cols) * 100}%`, kind };
  }),
);
</script>

<template>
  <div class="flex select-none">
    <!-- Row labels double as a one-octave keyboard -->
    <div class="flex w-14 shrink-0 flex-col pr-1.5">
      <button
        v-for="r in rows"
        :key="r.midi"
        type="button"
        class="num flex items-center justify-end gap-1 pr-1.5 text-[11px] leading-none transition-colors hover:text-accent"
        :class="[r.tonic ? 'font-bold text-ink' : r.diatonic ? 'text-muted' : 'text-muted/40']"
        :style="{ height: `${ROW_PX}px` }"
        :title="noteName(r.midi, keyDef)"
        @click="emit('sound', r.midi)"
      >
        <span v-if="r.octave" class="text-[9px] font-normal text-muted">{{ r.octave }}</span>{{ r.label }}
      </button>
    </div>

    <div class="min-w-0 flex-1 overflow-x-auto">
      <div
        ref="grid"
        class="relative flex touch-none flex-col overflow-hidden rounded-xl bg-canvas"
        :class="disabled ? 'cursor-default' : 'cursor-crosshair'"
        :style="{ minWidth: `${cols * COL_MIN_PX}px`, height: `${count * ROW_PX}px` }"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="draft = null"
      >
        <!-- Row shading: chromatic rows darker, tonic row tinted -->
        <div
          v-for="r in rows"
          :key="r.midi"
          class="shrink-0 border-b border-surface last:border-b-0"
          :style="{ height: `${ROW_PX}px` }"
          :class="r.tonic ? 'bg-accent-soft/60' : r.diatonic ? '' : 'bg-subtle'"
        />
        <span
          v-for="l in lines"
          :key="l.left"
          class="pointer-events-none absolute inset-y-0 w-px"
          :class="l.kind === 'bar' ? 'bg-ink/50' : l.kind === 'beat' ? 'bg-line-strong' : 'bg-line/60'"
          :style="{ left: l.left }"
        />

        <!-- Missed answer notes -->
        <div
          v-for="(n, i) in result?.missed ?? []"
          :key="`m${i}`"
          class="pointer-events-none absolute p-px"
          :style="box(n)"
        >
          <div class="size-full rounded-md border-2 border-dashed border-good" />
        </div>

        <!-- Drawn notes -->
        <div
          v-for="(n, i) in notes"
          :key="`${n.midi}-${n.start}`"
          class="absolute p-px"
          :style="box(n)"
          @pointerdown.stop="!disabled && emit('remove', i)"
        >
          <div
            class="size-full rounded-md transition-colors"
            :class="result ? (result.good[i] ? 'bg-good' : 'bg-bad') : 'bg-accent hover:bg-accent/80'"
          />
        </div>

        <div v-if="draft" class="pointer-events-none absolute p-px" :style="box(draft)">
          <div class="size-full rounded-md bg-accent/60" />
        </div>
      </div>
    </div>
  </div>
</template>
