<script setup lang="ts">
/**
 * Scrolling pitch graph. The parent pushes samples into `samples`
 * (time in ms, fractional MIDI or null for silence).
 */
const props = defineProps<{
  samples: { t: number; midi: number | null }[];
  target: number | null;
  /** Allowed deviation in cents, drawn as a band around the target. */
  tolerance: number;
  low: number;
  high: number;
  /** Fold sung pitches into the target's octave before drawing. */
  foldOctave?: boolean;
}>();

const WINDOW_MS = 6000;
const canvas = ref<HTMLCanvasElement>();
let raf = 0;

function draw() {
  const c = canvas.value;
  if (!c) return;
  const dpr = window.devicePixelRatio || 1;
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (c.width !== w * dpr || c.height !== h * dpr) {
    c.width = w * dpr;
    c.height = h * dpr;
  }
  const g = c.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const css = getComputedStyle(c);
  const color = (v: string) => css.getPropertyValue(v).trim();
  const lo = props.low - 1;
  const hi = props.high + 1;
  const y = (m: number) => h - ((m - lo) / (hi - lo)) * h;

  // Semitone grid, stronger on C.
  g.lineWidth = 1;
  for (let m = Math.ceil(lo); m <= hi; m++) {
    g.strokeStyle = color("--line");
    g.globalAlpha = mod(m, 12) === 0 ? 1 : 0.45;
    g.beginPath();
    g.moveTo(0, Math.round(y(m)) + 0.5);
    g.lineTo(w, Math.round(y(m)) + 0.5);
    g.stroke();
  }
  g.globalAlpha = 1;

  // Target band.
  if (props.target !== null) {
    const band = props.tolerance / 100;
    g.fillStyle = color("--accent");
    g.globalAlpha = 0.16;
    g.fillRect(0, y(props.target + band), w, y(props.target - band) - y(props.target + band));
    g.globalAlpha = 1;
    g.strokeStyle = color("--accent");
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(0, y(props.target));
    g.lineTo(w, y(props.target));
    g.stroke();
    g.setLineDash([]);
  }

  // Pitch line.
  const now = performance.now();
  g.strokeStyle = color("--ink");
  g.lineWidth = 2;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.beginPath();
  let drawing = false;
  for (const s of props.samples) {
    const age = now - s.t;
    if (age > WINDOW_MS) continue;
    if (s.midi === null) {
      drawing = false;
      continue;
    }
    let m = s.midi;
    if (props.foldOctave && props.target !== null) m = props.target + mod(m - props.target + 6, 12) - 6;
    const x = w - (age / WINDOW_MS) * w;
    if (drawing) g.lineTo(x, y(m));
    else g.moveTo(x, y(m));
    drawing = true;
  }
  g.stroke();

  raf = requestAnimationFrame(draw);
}

onMounted(() => (raf = requestAnimationFrame(draw)));
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<template>
  <canvas ref="canvas" class="h-40 w-full rounded-2xl bg-canvas" />
</template>
