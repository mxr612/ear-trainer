<script setup lang="ts">
const props = defineProps<{
  low: number;
  high: number;
  marks?: Record<number, KeyMark>;
  disabled?: boolean;
  /** Custom labels; C keys are labelled by default. */
  labels?: Record<number, string>;
}>();

const emit = defineEmits<{ press: [midi: number] }>();

const BLACK = new Set([1, 3, 6, 8, 10]);
const isBlack = (m: number) => BLACK.has(mod(m, 12));

const range = computed(() => {
  let lo = props.low;
  let hi = props.high;
  if (isBlack(lo)) lo--;
  if (isBlack(hi)) hi++;
  return { lo, hi };
});

const whites = computed(() => {
  const out: number[] = [];
  for (let m = range.value.lo; m <= range.value.hi; m++) if (!isBlack(m)) out.push(m);
  return out;
});

const blacks = computed(() => {
  const out: { midi: number; left: number }[] = [];
  const w = 100 / whites.value.length;
  whites.value.forEach((m, i) => {
    if (m + 1 <= range.value.hi && isBlack(m + 1)) out.push({ midi: m + 1, left: (i + 1) * w });
  });
  return out;
});

const pressed = ref<number | null>(null);

function down(midi: number) {
  if (props.disabled) return;
  pressed.value = midi;
  emit("press", midi);
}

function up() {
  pressed.value = null;
}

function label(m: number) {
  return props.labels?.[m] ?? (mod(m, 12) === 0 ? midiToName(m) : "");
}

// Keys held on a connected MIDI keyboard light up too.
const { held } = useMidi();

function stateOf(m: number) {
  if (pressed.value === m || held.has(m)) return "pressed";
  return props.marks?.[m] ?? "none";
}
</script>

<template>
  <div class="keyboard" :class="disabled && 'pointer-events-none opacity-60'">
    <div class="relative h-36 touch-none select-none sm:h-48" @pointerup="up" @pointerleave="up">
      <div class="flex h-full gap-1">
        <button
          v-for="m in whites"
          :key="m"
          type="button"
          class="white-key relative flex flex-1 items-end justify-center rounded-b-xl pb-3 text-[10px] font-medium"
          :data-state="stateOf(m)"
          :aria-label="midiToName(m)"
          @pointerdown.prevent="down(m)"
        >
          <span class="num" :class="marks?.[m] === 'hint' ? 'text-accent' : 'text-black/40'">{{ label(m) }}</span>
        </button>
      </div>
      <button
        v-for="b in blacks"
        :key="b.midi"
        type="button"
        class="black-key absolute top-0 h-[60%] -translate-x-1/2 rounded-b-lg"
        :data-state="stateOf(b.midi)"
        :style="{ left: `${b.left}%`, width: `${(100 / whites.length) * 0.6}%` }"
        :aria-label="midiToName(b.midi)"
        @pointerdown.prevent="down(b.midi)"
      />
    </div>
  </div>
</template>

<style scoped>
.white-key { background: var(--key-white); transition: background-color 0.1s; }
.white-key:hover { background: color-mix(in srgb, var(--key-white) 92%, #202124); }
.white-key[data-state="pressed"] { background: var(--accent); }
.white-key[data-state="pressed"] span { color: var(--accent-ink); }
.white-key[data-state="hint"] { background: color-mix(in srgb, var(--key-white) 82%, var(--blue)); }
.white-key[data-state="correct"] { background: color-mix(in srgb, var(--key-white) 70%, var(--green)); }
.white-key[data-state="wrong"] { background: color-mix(in srgb, var(--key-white) 70%, var(--red)); }

.black-key { z-index: 2; background: var(--key-black); transition: background-color 0.1s; }
.black-key:hover { background: color-mix(in srgb, var(--key-black) 80%, #fff); }
.black-key[data-state="pressed"],
.black-key[data-state="hint"] { background: var(--accent); }
.black-key[data-state="correct"] { background: var(--green); }
.black-key[data-state="wrong"] { background: var(--red); }
</style>
