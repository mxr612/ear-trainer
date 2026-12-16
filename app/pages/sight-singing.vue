<script setup lang="ts">
import { Mic, MicOff, Play, Music2, SkipForward, ArrowRight, RotateCcw, Headphones } from "@lucide/vue";

useHead({ title: "视唱 · 练耳" });

/** How long a pitch must be held in tune to count as sung (ms). */
const HOLD_MS = 400;
/** Short dropouts in detection shorter than this don't reset the hold (ms). */
const GRACE_MS = 150;

const settings = useLocalState("sing.settings", {
  key: "C",
  length: 5,
  tolerance: 40,
  foldOctave: true,
  solfege: true,
});
const showSettings = ref(false);
const stats = useStats("sing");
const extra = useLocalState("sing.extra", { sumCents: 0, notes: 0 });

const { play, preload } = usePiano();
onMounted(preload);

type Phase = "idle" | "ready" | "singing" | "done";
interface NoteResult {
  hit: boolean;
  /** Mean signed deviation in cents while holding the note. */
  cents: number;
}

const phase = ref<Phase>("idle");
const round = shallowRef<{ key: KeyDef; melody: number[] } | null>(null);
const idx = ref(0);
const results = ref<NoteResult[]>([]);
const holdProgress = ref(0);
const liveCents = ref<number | null>(null);
const startedAt = ref(0);
const elapsed = ref(0);

// Pitch history for the trace (not reactive; the canvas redraws every frame).
const samples = markRaw<{ t: number; midi: number | null }[]>([]);
let holdStart: number | null = null;
let lastInTune = 0;
let holdCents: number[] = [];

const target = computed(() => (phase.value === "singing" && round.value ? round.value.melody[idx.value] ?? null : null));

function deviation(midi: number, tgt: number) {
  let diff = midi - tgt;
  if (settings.value.foldOctave) diff = mod(diff + 6, 12) - 6;
  return diff * 100;
}

function onFrame(r: PitchReading | null, now: number) {
  samples.push({ t: now, midi: r?.midi ?? null });
  while (samples.length && samples[0]!.t < now - 7000) samples.shift();

  const tgt = target.value;
  if (tgt === null) return;
  liveCents.value = r ? deviation(r.midi, tgt) : null;

  const inTune = r !== null && Math.abs(liveCents.value!) <= settings.value.tolerance;
  if (inTune) {
    lastInTune = now;
    holdStart ??= now;
    holdCents.push(liveCents.value!);
    holdProgress.value = Math.min(1, (now - holdStart) / HOLD_MS);
    if (now - holdStart >= HOLD_MS) advance(true);
  } else if (now - lastInTune > GRACE_MS) {
    holdStart = null;
    holdCents = [];
    holdProgress.value = 0;
  }
}

const mic = usePitchDetector(onFrame);

function resetHold() {
  holdStart = null;
  holdCents = [];
  holdProgress.value = 0;
  liveCents.value = null;
}

function advance(hit: boolean) {
  const cents = holdCents.length ? holdCents.reduce((a, b) => a + b, 0) / holdCents.length : 0;
  results.value.push({ hit, cents });
  resetHold();
  idx.value++;
  if (idx.value >= round.value!.melody.length) finish();
}

function finish() {
  phase.value = "done";
  elapsed.value = (performance.now() - startedAt.value) / 1000;
  const hits = results.value.filter((r) => r.hit);
  extra.value.sumCents += hits.reduce((a, r) => a + Math.abs(r.cents), 0);
  extra.value.notes += hits.length;
  stats.record(round.value!.key.id, hits.length === results.value.length);
}

function newMelody() {
  const k = keyById(settings.value.key);
  const t = tonicMidi(k);
  round.value = { key: k, melody: generateMelody(k, { length: settings.value.length, low: t - 5, high: t + 9, maxLeap: 3, repeatWeight: 0 }) };
  restart();
}

function restart() {
  idx.value = 0;
  results.value = [];
  resetHold();
  phase.value = "ready";
}

async function startSinging() {
  if (!round.value) return;
  const ok = await mic.start();
  if (!ok) return;
  restart();
  phase.value = "singing";
  startedAt.value = performance.now();
}

function skip() {
  if (phase.value === "singing") advance(false);
}

/** Tonic chord arpeggio, then the tonic. */
function playTonic() {
  const t = tonicMidi(shownKey.value);
  play([
    { midi: t, offset: 0, duration: 0.5 },
    { midi: t + 4, offset: 0.35, duration: 0.5 },
    { midi: t + 7, offset: 0.7, duration: 0.5 },
    { midi: t, offset: 1.2, duration: 1.2 },
  ]);
}

function playFirst() {
  if (round.value) play([{ midi: round.value.melody[0]!, offset: 0, duration: 1.2 }]);
}

function playMelody() {
  if (round.value) play(round.value.melody.map((midi, i) => ({ midi, offset: i * 0.7, duration: 0.66 })));
}

// ----- Display -----

const shownKey = computed(() => round.value?.key ?? keyById(settings.value.key));
const shownLength = computed(() => round.value?.melody.length ?? settings.value.length);
/** Before the first melody the staff shows empty slots, so the card keeps its shape. */
const abc = computed(() =>
  round.value
    ? melodyToAbc(round.value.melody, round.value.key, { solfege: settings.value.solfege })
    : melodyToAbc([], shownKey.value, { solfege: settings.value.solfege, placeholders: shownLength.value }),
);

const marks = computed(() => {
  const m: Record<number, NoteMark> = {};
  results.value.forEach((r, i) => (m[i] = r.hit ? "good" : "bad"));
  if (phase.value === "singing") m[idx.value] = "current";
  if (!round.value) for (let i = 0; i < shownLength.value; i++) m[i] = "ghost";
  return m;
});

const targetName = computed(() => {
  if (!round.value || target.value === null) return "";
  const k = round.value.key;
  return `${SOLFEGE[scaleDegree(target.value, k)]} · ${noteName(target.value, k)}`;
});

const sungName = computed(() => (mic.reading.value ? midiToName(Math.round(mic.reading.value.midi)) : "—"));

/** Position (0-100%) of the live pitch on a ±100 cent meter. */
const meterPos = computed(() => {
  if (liveCents.value === null) return null;
  return 50 + Math.max(-100, Math.min(100, liveCents.value)) / 2;
});

const score = computed(() => {
  const hits = results.value.filter((r) => r.hit);
  const avg = hits.length ? hits.reduce((a, r) => a + Math.abs(r.cents), 0) / hits.length : null;
  let verdict = "继续加油";
  if (hits.length === results.value.length && avg !== null) {
    verdict = avg <= 12 ? "非常准！" : avg <= 22 ? "唱得很好" : "不错";
  }
  return { hits: hits.length, total: results.value.length, avg, verdict };
});

const traceRange = computed(() => {
  if (!round.value) return { low: 55, high: 79 };
  const t = tonicMidi(round.value.key);
  return { low: t - 6, high: t + 10 };
});

const summary = computed(
  () =>
    `${keyById(settings.value.key).name} 大调 · ${settings.value.length} 个音 · 容差 ±${settings.value.tolerance} 音分${settings.value.foldOctave ? " · 不限八度" : ""}`,
);

const avgDeviation = computed(() => (extra.value.notes ? `${Math.round(extra.value.sumCents / extra.value.notes)}¢` : "—"));

function resetAll() {
  stats.reset();
  extra.value = { sumCents: 0, notes: 0 };
}

useHotkeys((e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (phase.value === "idle" || phase.value === "done") newMelody();
    else if (phase.value === "ready") startSinging();
  } else if (e.key === "ArrowRight" && phase.value === "singing") {
    e.preventDefault();
    skip();
  } else if (e.key === " " && phase.value !== "singing") {
    e.preventDefault();
    playTonic();
  }
});
</script>

<template>
  <div class="space-y-6">
    <PageHeader :icon="Mic" eyebrow="Sight-singing" title="视唱" description="看谱演唱。听好主音后开始，唱准当前音并保持片刻，就会进入下一个音。" />

    <SettingsPanel v-model:open="showSettings" :summary="summary" :note="phase === 'ready' || phase === 'singing' ? '调、长度的修改会从下一条旋律开始生效。' : undefined">
      <SettingRow label="调">
        <ChipGroup v-model="settings.key" :options="KEYS.map((k) => ({ value: k.id, label: `${k.name} 大调` }))" />
      </SettingRow>
      <SettingRow label="长度">
        <ChipGroup v-model="settings.length" :options="[3, 4, 5, 6, 8].map((n) => ({ value: n, label: `${n} 个音` }))" />
      </SettingRow>
      <SettingRow label="容差" hint="唱出的音与目标相差在这个范围内即算唱准。100 音分 = 1 个半音。">
        <ChipGroup v-model="settings.tolerance" :options="[25, 40, 50].map((n) => ({ value: n, label: `±${n} 音分` }))" />
      </SettingRow>
      <SettingRow label="其他">
        <ToggleSwitch v-model="settings.foldOctave" label="不限八度（男声可低八度唱）" />
        <ToggleSwitch v-model="settings.solfege" label="显示唱名" class="sm:ml-4" />
      </SettingRow>
    </SettingsPanel>

    <section class="card overflow-hidden" :class="phase === 'singing' && 'is-live'">
      <!-- Idle shares the ready layout (pill row, staff with empty slots, one action block) so starting doesn't jump. -->
        <div class="space-y-5 p-5 sm:p-6">
          <div class="flex flex-wrap items-center gap-2">
            <span class="pill">{{ shownKey.name }} 大调 · {{ shownLength }} 个音</span>
            <div class="ml-auto flex gap-2">
              <button class="btn btn-secondary px-3" :disabled="!round || phase === 'singing'" @click="playFirst"><Play class="size-3.5" />首音</button>
              <button class="btn btn-secondary px-3" :disabled="phase === 'singing'" @click="playTonic">
                <Music2 class="size-4" />主音<span class="kbd ml-1 hidden sm:inline-flex">空格</span>
              </button>
            </div>
          </div>

          <StaffView :abc="abc" :marks="marks" :scale="1.6" />

          <!-- Idle -->
          <div v-if="phase === 'idle'" class="flex flex-col items-center gap-3 py-2 text-center">
            <p class="flex min-h-10 flex-wrap items-center justify-center gap-x-2 text-sm text-muted">
              <span class="inline-flex items-center gap-1.5 font-medium text-ink"><Headphones class="size-4" />建议戴耳机</span>
              麦克风音频只在浏览器里处理，不会上传。
            </p>
            <button class="btn btn-primary btn-lg" @click="newMelody"><Play class="size-4" />来一条旋律<span class="kbd ml-1 hidden sm:inline-flex">↵</span></button>
          </div>

          <!-- Ready -->
          <div v-else-if="phase === 'ready'" class="flex flex-col items-center gap-3 py-2 text-center">
            <p class="flex min-h-10 items-center text-sm text-muted">先听一下主音，心里找好 do 的位置，然后开始。</p>
            <button class="btn btn-primary btn-lg" @click="startSinging">
              <Mic class="size-4" />开始演唱<span class="kbd ml-1 hidden sm:inline-flex">↵</span>
            </button>
            <p v-if="mic.error.value" class="max-w-md rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">
              <MicOff class="mr-1 inline size-4 align-[-3px]" />{{ MIC_ERROR_TEXT[mic.error.value] }}
            </p>
          </div>

          <!-- Singing -->
          <div v-else-if="phase === 'singing'" class="space-y-4">
            <div class="grid grid-cols-[1fr_auto] items-end gap-4">
              <div>
                <div class="label">请唱</div>
                <Transition name="pop" mode="out-in"><div :key="idx" class="text-4xl font-semibold tracking-tight">{{ targetName }}</div></Transition>
              </div>
              <div class="text-right">
                <div class="label">你在唱</div>
                <div class="num text-3xl font-semibold" :class="mic.reading.value ? 'text-ink' : 'text-muted/40'">{{ sungName }}</div>
              </div>
            </div>

            <!-- Cents meter -->
            <div>
              <div class="relative h-3 overflow-hidden rounded-full bg-canvas">
                <div
                  class="absolute inset-y-0 bg-good-soft"
                  :style="{ left: `${50 - settings.tolerance / 2}%`, right: `${50 - settings.tolerance / 2}%` }"
                />
                <div class="absolute inset-y-0 left-1/2 w-px bg-good" />
                <div
                  v-if="meterPos !== null"
                  class="absolute top-1/2 h-full w-1 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-75"
                  :class="Math.abs(liveCents!) <= settings.tolerance ? 'bg-good' : 'bg-bad'"
                  :style="{ left: `${meterPos}%` }"
                />
              </div>
              <div class="mt-1.5 flex justify-between text-[11px] text-muted">
                <span>偏低</span>
                <span class="tabular-nums">{{ liveCents === null ? "等待声音…" : `${liveCents > 0 ? "+" : ""}${Math.round(liveCents)} 音分` }}</span>
                <span>偏高</span>
              </div>
              <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas">
                <div class="h-full bg-accent transition-[width] duration-75" :style="{ width: `${holdProgress * 100}%` }" />
              </div>
            </div>

            <PitchTrace
              :samples="samples"
              :target="target"
              :tolerance="settings.tolerance"
              :low="traceRange.low"
              :high="traceRange.high"
              :fold-octave="settings.foldOctave"
            />

            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 text-xs text-muted">
                <span class="rec-dot size-2 rounded-full bg-bad" />
                正在聆听
                <span class="h-1.5 w-16 overflow-hidden rounded-full bg-canvas">
                  <span class="block h-full bg-muted" :style="{ width: `${Math.min(100, mic.level.value * 600)}%` }" />
                </span>
              </div>
              <button class="btn btn-ghost px-3 py-1.5" @click="skip"><SkipForward class="size-4" />跳过这个音<span class="kbd ml-1 hidden sm:inline-flex">→</span></button>
            </div>
          </div>

          <!-- Done -->
          <div v-else-if="phase === 'done'" class="space-y-4">
            <div class="flex flex-col items-center rounded-2xl bg-canvas py-8 text-center">
                            <Transition name="pop" appear>
                <div class="text-3xl font-semibold tracking-tight" :class="score.hits === score.total ? 'text-good' : 'text-ink'">{{ score.verdict }}</div>
              </Transition>
              <div class="mt-4 grid grid-cols-3 gap-8 text-center">
                <div>
                  <div class="num text-2xl font-semibold">{{ score.hits }}/{{ score.total }}</div>
                  <div class="text-xs text-muted">唱准</div>
                </div>
                <div>
                  <div class="num text-2xl font-semibold">{{ score.avg === null ? "—" : `${Math.round(score.avg)}¢` }}</div>
                  <div class="text-xs text-muted">平均偏差</div>
                </div>
                <div>
                  <div class="num text-2xl font-semibold">{{ elapsed.toFixed(1) }}s</div>
                  <div class="text-xs text-muted">用时</div>
                </div>
              </div>
              <div class="mt-5 flex flex-wrap justify-center gap-1.5">
                <span
                  v-for="(r, i) in results"
                  :key="i"
                  class="rounded-md px-2 py-1 text-xs tabular-nums"
                  :class="r.hit ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad'"
                >
                  {{ SOLFEGE[scaleDegree(round!.melody[i]!, round!.key)] }}
                  {{ r.hit ? `${r.cents > 0 ? "+" : ""}${Math.round(r.cents)}` : "跳过" }}
                </span>
              </div>
            </div>
            <div class="flex flex-wrap justify-between gap-2">
              <div class="flex gap-2">
                <button class="btn btn-ghost px-3" @click="playMelody"><Play class="size-4" />听原旋律</button>
                <button class="btn btn-ghost px-3" @click="startSinging"><RotateCcw class="size-4" />再唱一次</button>
              </div>
              <button class="btn btn-primary" @click="newMelody">
                下一条<ArrowRight class="size-4" /><span class="kbd ml-1 hidden sm:inline-flex">↵</span>
              </button>
            </div>
          </div>
        </div>
      <!-- Overlaid in the bottom padding so it never pushes content -->
      <PianoStatus class="pointer-events-none absolute inset-x-0 bottom-1.5 text-center" />
    </section>

    <StatsPanel
      :ring="stats.accuracy.value"
      ring-label="完整唱准"
      :items="[
        { label: '已唱旋律', value: stats.state.value.total },
        { label: '平均偏差', value: avgDeviation },
        { label: '最佳连对', value: stats.state.value.bestStreak },
      ]"
      breakdown-title="各调完整唱准率"
      :breakdown="KEYS.map((k) => ({ label: `${k.name} 大调`, value: stats.accuracyOf(k.id) }))"
      @reset="resetAll"
    />
  </div>
</template>

<style scoped>
.rec-dot { animation: blink 1.2s steps(2, start) infinite; }
@keyframes blink { to { opacity: 0.25; } }
</style>
