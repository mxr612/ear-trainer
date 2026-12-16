<script setup lang="ts">

/**
 * Height of one staff row at scale 1 for the widest note range the exercises generate
 * (a fourth below the tonic to an octave above), measured across all keys; lyrics add a line.
 */
const ROW_PX = 88;
const LYRIC_PX = 24;

const props = defineProps<{
  abc: string;
  /** note index -> highlight */
  marks?: Record<number, NoteMark>;
  scale?: number;
}>();

const el = ref<HTMLDivElement>();
let lib: typeof import("abcjs") | null = null;

/**
 * The rendered height depends on the notes (ledger lines, lyrics), and abcjs loads lazily.
 * Reserve an estimate up front and never shrink afterwards, so content below doesn't jump.
 */
const reserve = () => Math.round((props.scale ?? 1.4) * (ROW_PX + (/\nw:/.test(props.abc) ? LYRIC_PX : 0)));
const minHeight = ref(reserve());

function applyMarks() {
  if (!el.value) return;
  el.value.querySelectorAll(".abcjs-note").forEach((node, i) => {
    node.classList.remove("note-current", "note-good", "note-bad", "note-dim", "note-ghost", "note-next");
    const mark = props.marks?.[i];
    if (mark) node.classList.add(`note-${mark}`);
  });
}

async function render() {
  if (!el.value) return;
  if (!lib) {
    const mod = await import("abcjs");
    lib = ((mod as { default?: typeof import("abcjs") }).default ?? mod) as typeof import("abcjs");
  }
  const scale = props.scale ?? 1.4;
  // Lay the staff out across the full container width at a constant note size.
  lastWidth = el.value.clientWidth;
  lib.renderAbc(el.value, props.abc, {
    add_classes: true,
    foregroundColor: "currentColor",
    // Responsive mode scales the SVG to the container; choosing staffwidth = width / scale
    // keeps the glyphs at a constant visual size while %%stretchlast spreads the notes.
    responsive: "resize",
    staffwidth: Math.max(200, lastWidth / scale),
    paddingtop: 0,
    paddingbottom: 0,
    paddingleft: 0,
    paddingright: 0,
  });
  applyMarks();
  const h = Math.ceil(el.value.querySelector("svg")?.getBoundingClientRect().height ?? 0);
  if (h > minHeight.value) minHeight.value = h;
}

let lastWidth = 0;
let resizeTimer: ReturnType<typeof setTimeout> | undefined;
let observer: ResizeObserver | null = null;

onMounted(() => {
  render();
  observer = new ResizeObserver(() => {
    // Skip the observer's initial call and sub-pixel jitter.
    if (!el.value || !lastWidth || Math.abs(el.value.clientWidth - lastWidth) < 8) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // Width changed: the old height no longer applies.
      minHeight.value = reserve();
      render();
    }, 120);
  });
  observer.observe(el.value!);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  clearTimeout(resizeTimer);
});
watch(() => props.abc, render);
watch(() => props.marks, applyMarks, { deep: true });
</script>

<template>
  <div ref="el" class="staff w-full" :style="{ minHeight: `${minHeight}px` }" />
</template>
