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
const session = reactive({ total: 0, perfect: 0 });
const guard = useInputGuard();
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
  guard.arm();
  phase.value = "done";
  elapsed.value = (performance.now() - startedAt.value) / 1000;
  const hits = results.value.filter((r) => r.hit);
  extra.value.sumCents += hits.reduce((a, r) => a + Math.abs(r.cents), 0);
  extra.value.notes += hits.length;
  const perfect = hits.length === results.value.length;
  stats.record(round.value!.key.id, perfect);
  session.total++;
  if (perfect) session.perfect++;
}

const sessionText = computed(() => (session.total ? `本次 ${session.perfect}/${session.total} 条唱准` : ""));

function newMelody() {
  if (phase.value === "singing" || guard.blocked()) return;
  guard.arm();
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
  if (!round.value || guard.blocked()) return;
  guard.arm();
  const ok = await mic.start();
  if (!ok) return;
  restart();
  phase.value = "singing";
  startedAt.value = performance.now();
}

function skip() {
  if (phase.value === "singing" && !guard.blocked()) advance(false);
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
    <PageHeader :icon="Mic" eyebrow="Sight-singing" title="视唱">
      <template #actions>
        <SettingsSheet v-model:open="showSettings">
          <SettingRow label="调">
            <ChipGroup v-model="settings.key" :options="KEYS.map((k) => ({ value: k.id, label: `${k.name} 大调` }))" />
          </SettingRow>
          <SettingRow label="长度">
            <ChipGroup v-model="settings.length" :options="[3, 4, 5, 6, 8].map((n) => ({ value: n, label: `${n} 个音` }))" />
          </SettingRow>
          <SettingRow label="容差">
            <ChipGroup v-model="settings.tolerance" :options="[25, 40, 50].map((n) => ({ value: n, label: `±${n} 音分` }))" />
          </SettingRow>
          <SettingRow label="其他">
            <ToggleSwitch v-model="settings.foldOctave" label="不限八度（男声可低八度唱）" />
            <ToggleSwitch v-model="settings.solfege" label="显示唱名" class="sm:ml-4" />
          </SettingRow>
    
        </SettingsSheet>
      </template>
    </PageHeader>

    <PracticeCard :context="summary" :session="sessionText" :live="phase === 'singing'" @settings="showSettings = true">
      <StaffView :abc="abc" :marks="marks" :scale="1.6" />

      <p v-if="phase === 'ready' && mic.error.value" class="mt-4 rounded-xl bg-bad-soft px-4 py-2.5 text-sm text-bad">
        <MicOff class="mr-1 inline size-4 align-[-3px]" />{{ MIC_ERROR_TEXT[mic.error.value] }}
      </p>

      <!-- Singing -->
      <div v-if="phase === 'singing'" class="mt-5 space-y-4">
        <div class="grid grid-cols-[1fr_auto] items-end gap-4">
          <div>
            <div class="label">目标</div>
            <Transition name="pop" mode="out-in"><div :key="idx" class="text-4xl font-semibold tracking-tight">{{ targetName }}</div></Transition>
          </div>
          <div class="text-right">
            <div class="label flex items-center justify-end gap-1.5"><span class="rec-dot size-2 rounded-full bg-bad" />你的音高</div>
            <div class="num text-3xl font-semibold" :class="mic.reading.value ? 'text-ink' : 'text-muted/40'">{{ sungName }}</div>
          </div>
        </div>

        <!-- Cents meter: green zone = tolerance; the bar below fills while the note is held in tune. -->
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
            <span class="num">{{ liveCents === null ? "—" : `${liveCents > 0 ? "+" : ""}${Math.round(liveCents)}¢` }}</span>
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
      </div>

      <!-- Result -->
      <div v-else-if="phase === 'done'" class="mt-5 rounded-2xl bg-canvas p-5">
        <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
          <div class="text-2xl font-semibold tracking-tight" :class="score.hits === score.total ? 'text-good' : 'text-ink'">{{ score.verdict }}</div>
          <div class="flex gap-6 text-sm">
            <span><b class="num text-lg">{{ score.hits }}/{{ score.total }}</b> <span class="text-muted">唱准</span></span>
            <span><b class="num text-lg">{{ score.avg === null ? "—" : `${Math.round(score.avg)}¢` }}</b> <span class="text-muted">偏差</span></span>
            <span><b class="num text-lg">{{ elapsed.toFixed(1) }}s</b> <span class="text-muted">用时</span></span>
          </div>
        </div>
        <div class="mt-4 flex flex-wrap gap-1.5">
          <span
            v-for="(r, i) in results"
            :key="i"
            class="rounded-full px-3 py-1 text-xs tabular-nums"
            :class="r.hit ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad'"
          >
            {{ SOLFEGE[scaleDegree(round!.melody[i]!, round!.key)] }}
            {{ r.hit ? `${r.cents > 0 ? "+" : ""}${Math.round(r.cents)}¢` : "跳过" }}
          </span>
        </div>
      </div>

      <template #secondary>
        <button class="btn btn-ghost px-3" :disabled="phase === 'singing'" @click="playTonic">
          <Music2 class="size-4" />主音<span class="kbd ml-1 hidden sm:inline-flex">空格</span>
        </button>
        <button class="btn btn-ghost px-3" :disabled="!round || phase === 'singing'" title="首音" @click="playFirst">
          <Play class="size-4" /><span class="hidden sm:inline">首音</span>
        </button>
        <template v-if="phase === 'done'">
          <button class="btn btn-ghost px-3" title="听原旋律" @click="playMelody"><Headphones class="size-4" /><span class="hidden sm:inline">原旋律</span></button>
          <button class="btn btn-ghost px-3" title="再唱一次" @click="startSinging"><RotateCcw class="size-4" /><span class="hidden sm:inline">再唱</span></button>
        </template>
      </template>
      <template #primary>
        <NextButton v-if="phase === 'idle'" hotkey="↵" @click="newMelody"><Play class="size-4" />来一条旋律</NextButton>
        <NextButton v-else-if="phase === 'ready'" hotkey="↵" @click="startSinging"><Mic class="size-4" />开始演唱</NextButton>
        <button v-else-if="phase === 'singing'" class="btn btn-secondary" @click="skip">
          跳过这个音<SkipForward class="size-4" /><span class="kbd ml-1 hidden sm:inline-flex">→</span>
        </button>
        <NextButton v-else hotkey="↵" @click="newMelody">下一条<ArrowRight class="size-4" /></NextButton>
      </template>
    </PracticeCard>

    <StatsPanel
      :figures="[
        { label: '完整唱准率', value: stats.accuracy.value === null ? '—' : `${stats.accuracy.value}%` },
        { label: '平均偏差', value: avgDeviation },
        { label: '已唱', value: stats.state.value.total },
      ]"
      :rows="KEYS.map((k) => ({ label: `${k.name} 大调`, value: stats.accuracyOf(k.id), count: stats.countOf(k.id) }))"
      rows-title="各调完整唱准率"
      @reset="resetAll"
    />
  </div>
</template>

<style scoped>
.rec-dot { animation: blink 1.2s steps(2, start) infinite; }
@keyframes blink { to { opacity: 0.25; } }
</style>
