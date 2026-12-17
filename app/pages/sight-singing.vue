<script setup lang="ts">
import { Mic, MicOff, Play, Music2, Square, ArrowRight, Headphones } from "@lucide/vue";

useHead({ title: "视唱 · 练耳" });

const TEMPOS = [
  { value: "slow", label: "慢", beat: 1.1 },
  { value: "mid", label: "中", beat: 0.8 },
  { value: "fast", label: "快", beat: 0.6 },
] as const;
/** The start of each note's beat is ignored, so a late or sliding entry isn't scored. */
const ONSET = 0.3;
/** A note counts as sung when pitch was detected in at least this share of its scored frames. */
const MIN_VOICED = 0.3;

const settings = useLocalState("sing.settings", {
  key: "C",
  length: 6,
  tempo: "mid" as (typeof TEMPOS)[number]["value"],
  range: "mid" as RangeId,
  rhythm: "varied" as RhythmMode,
  tolerance: 40,
  foldOctave: true,
  solfege: true,
});
const showSettings = ref(false);
const stats = useStats("sing");
const extra = useLocalState("sing.extra", { sumCents: 0, notes: 0 });

const { play, preload, stop: stopPiano } = usePiano();
onMounted(preload);

type Phase = "idle" | "ready" | "singing" | "done";
interface NoteResult {
  status: "hit" | "off" | "miss";
  /** Median signed deviation in cents over the note's beat. */
  cents: number;
}

const phase = ref<Phase>("idle");
const session = reactive({ total: 0, perfect: 0 });
const guard = useInputGuard();
interface Round {
  key: KeyDef;
  melody: number[];
  durations: number[];
  /** Note onsets in beats. */
  starts: number[];
  /** Total length in beats. */
  length: number;
  barBeats: number;
  beat: number;
}
const round = shallowRef<Round | null>(null);
/** Index of the note whose beat is sounding now; -1 during the count-in. */
const idx = ref(-1);
/** Count-in beats left before the first note. */
const countIn = ref(0);
const results = ref<NoteResult[]>([]);

// Pitch history for the trace (not reactive; the canvas redraws every frame).
const samples = markRaw<{ t: number; midi: number | null }[]>([]);
let startsAt = 0;
let frames: number[] = [];
let devs: number[][] = [];

const target = computed(() => (phase.value === "singing" && round.value && idx.value >= 0 ? round.value.melody[idx.value] ?? null : null));

function deviation(midi: number, tgt: number) {
  let diff = midi - tgt;
  if (settings.value.foldOctave) diff = mod(diff + 6, 12) - 6;
  return diff * 100;
}

/** The beat clock: notes advance in time whether or not they were sung. */
function onFrame(r: PitchReading | null, now: number) {
  samples.push({ t: now, midi: r?.midi ?? null });
  while (samples.length && samples[0]!.t < now - 7000) samples.shift();
  if (phase.value !== "singing" || !round.value || !startsAt) return;

  const rd = round.value;
  const beats = (now - startsAt) / (rd.beat * 1000);
  if (beats < 0) {
    countIn.value = Math.ceil(-beats);
    return;
  }
  countIn.value = 0;
  if (beats >= rd.length) return finish();
  let i = rd.starts.length - 1;
  while (rd.starts[i]! > beats) i--;
  idx.value = i;
  if ((beats - rd.starts[i]!) / rd.durations[i]! < ONSET) return;
  frames[i]!++;
  if (r) devs[i]!.push(deviation(r.midi, round.value.melody[i]!));
}

const mic = usePitchDetector(onFrame);

function median(xs: number[]) {
  const a = [...xs].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m]! : (a[m - 1]! + a[m]!) / 2;
}

function finish() {
  guard.arm();
  phase.value = "done";
  idx.value = -1;
  results.value = round.value!.melody.map((_, i) => {
    const d = devs[i]!;
    if (!frames[i] || d.length / frames[i]! < MIN_VOICED) return { status: "miss", cents: 0 };
    const cents = median(d);
    return { status: Math.abs(cents) <= settings.value.tolerance ? "hit" : "off", cents };
  });
  const hits = results.value.filter((r) => r.status === "hit");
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
  const k = resolveKey(settings.value.key);
  const range = rangeOf(k, settings.value.range);
  const barBeats = settings.value.rhythm === "varied" ? pick([3, 4]) : 4;
  const durations = generateRhythm(settings.value.length, barBeats, settings.value.rhythm);
  const { starts, total } = onsets(durations);
  round.value = {
    key: k,
    melody: generateMelody(k, { length: settings.value.length, low: range.low, high: range.high, maxLeap: range.leap, repeatWeight: 0 }),
    durations,
    starts,
    length: total,
    barBeats,
    beat: TEMPOS.find((x) => x.value === settings.value.tempo)!.beat,
  };
  results.value = [];
  phase.value = "ready";
}

/** One pass through the melody: a count-in on the tonic, then one beat per note. */
async function startSinging() {
  if (phase.value !== "ready" || !round.value || guard.blocked()) return;
  guard.arm();
  const ok = await mic.start();
  if (!ok) return;
  const { beat, key, barBeats } = round.value;
  const t = tonicMidi(key);
  frames = round.value.melody.map(() => 0);
  devs = round.value.melody.map(() => []);
  idx.value = -1;
  countIn.value = barBeats;
  startsAt = 0;
  phase.value = "singing";
  // One bar of tonic clicks as the count-in.
  await play(Array.from({ length: barBeats }, (_, i) => ({ midi: t, offset: i * beat, duration: beat * 0.3 })));
  // play() schedules 50ms ahead of the audio clock.
  startsAt = performance.now() + 50 + barBeats * beat * 1000;
}

/** Abandon this pass without scoring it. */
function abort() {
  if (phase.value !== "singing") return;
  stopPiano();
  idx.value = -1;
  countIn.value = 0;
  phase.value = "ready";
}

/** Tonic chord arpeggio, then the tonic. */
function playTonic() {
  const t = tonicMidi(shownKey.value);
  const [, third, fifth] = tonicTriad(shownKey.value);
  play([
    { midi: t, offset: 0, duration: 0.5 },
    { midi: t + third!, offset: 0.35, duration: 0.5 },
    { midi: t + fifth!, offset: 0.7, duration: 0.5 },
    { midi: t, offset: 1.2, duration: 1.2 },
  ]);
}

function playFirst() {
  if (round.value) play([{ midi: round.value.melody[0]!, offset: 0, duration: 1.2 }]);
}

function playMelody() {
  const r = round.value;
  if (r) play(r.melody.map((midi, i) => ({ midi, offset: r.starts[i]! * r.beat, duration: r.durations[i]! * r.beat * 0.95 })));
}

// ----- Display -----

const shownKey = computed(() => round.value?.key ?? keyById(settings.value.key));
const shownLength = computed(() => round.value?.melody.length ?? settings.value.length);
/** Before the first melody the staff shows empty slots, so the card keeps its shape. */
const abc = computed(() =>
  round.value
    ? melodyToAbc(round.value.melody, round.value.key, {
        solfege: settings.value.solfege,
        durations: round.value.durations,
        barBeats: round.value.barBeats,
      })
    : melodyToAbc([], shownKey.value, { solfege: settings.value.solfege, placeholders: shownLength.value }),
);

const marks = computed(() => {
  const m: Record<number, NoteMark> = {};
  results.value.forEach((r, i) => (m[i] = r.status === "hit" ? "good" : "bad"));
  if (phase.value === "singing" && idx.value >= 0) m[idx.value] = "current";
  if (!round.value) for (let i = 0; i < shownLength.value; i++) m[i] = "ghost";
  return m;
});

const sungName = computed(() => (mic.reading.value ? midiToName(Math.round(mic.reading.value.midi)) : "—"));

const score = computed(() => {
  const hits = results.value.filter((r) => r.status === "hit");
  const avg = hits.length ? hits.reduce((a, r) => a + Math.abs(r.cents), 0) / hits.length : null;
  let verdict = "继续加油";
  if (hits.length === results.value.length && avg !== null) {
    verdict = avg <= 12 ? "非常准！" : avg <= 22 ? "唱得很好" : "不错";
  }
  return { hits: hits.length, total: results.value.length, avg, verdict };
});

function centsText(c: number) {
  return `${c > 0 ? "+" : ""}${Math.round(c)}¢`;
}

const traceRange = computed(() => {
  if (!round.value) return { low: 55, high: 79 };
  const m = round.value.melody;
  return { low: Math.min(...m) - 2, high: Math.max(...m) + 2 };
});

const summary = computed(
  () =>
    `${keyLabel(settings.value.key)} · ${settings.value.length} 个音 · 音域${RANGES.find((r) => r.id === settings.value.range)!.label}${settings.value.rhythm === "varied" ? " · 节奏变化" : ""} · 速度${TEMPOS.find((t) => t.value === settings.value.tempo)!.label} · 容差 ±${settings.value.tolerance} 音分${settings.value.foldOctave ? " · 不限八度" : ""}`,
);



useHotkeys((e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (phase.value === "idle" || phase.value === "done") newMelody();
    else if (phase.value === "ready") startSinging();
  } else if (e.key === "Escape" && phase.value === "singing") {
    e.preventDefault();
    abort();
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
            <ChipGroup v-model="settings.key" :options="keyOptions()" />
          </SettingRow>
          <SettingRow label="音域">
            <ChipGroup v-model="settings.range" :options="RANGES.map((r) => ({ value: r.id, label: r.label }))" />
          </SettingRow>
          <SettingRow label="节奏">
            <ChipGroup v-model="settings.rhythm" :options="[{ value: 'even', label: '均匀' }, { value: 'varied', label: '变化' }]" />
          </SettingRow>
          <SettingRow label="长度">
            <ChipGroup v-model="settings.length" :options="[4, 6, 8, 10, 12].map((n) => ({ value: n, label: `${n} 个音` }))" />
          </SettingRow>
          <SettingRow label="速度">
            <ChipGroup v-model="settings.tempo" :options="TEMPOS.map((t) => ({ value: t.value, label: t.label }))" />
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

    <PracticeCard :context="summary" :session="sessionText" :live="phase === 'singing'">
      <StaffView :abc="abc" :marks="marks" :scale="1.6" />

      <p v-if="phase === 'ready' && mic.error.value" class="mt-4 rounded-xl bg-bad-soft px-4 py-2.5 text-sm text-bad">
        <MicOff class="mr-1 inline size-4 align-[-3px]" />{{ MIC_ERROR_TEXT[mic.error.value] }}
      </p>

      <!-- Singing: the beat moves on by itself; scoring happens at the end. -->
      <div v-if="phase === 'singing'" class="mt-5 space-y-4">
        <div class="flex h-10 items-center justify-between gap-4">
          <div class="flex items-center gap-1.5">
            <template v-if="countIn">
              <span
                v-for="n in round!.barBeats"
                :key="n"
                class="size-2.5 rounded-full transition-colors"
                :class="n <= round!.barBeats - countIn + 1 ? 'bg-accent' : 'bg-line'"
              />
            </template>
            <template v-else>
              <span
                v-for="(_, i) in round!.melody"
                :key="i"
                class="h-2.5 rounded-full transition-all"
                :class="i === idx ? 'w-6 bg-accent' : i < idx ? 'w-2.5 bg-ink/40' : 'w-2.5 bg-line'"
              />
            </template>
          </div>
          <div class="flex items-center gap-2">
            <span class="rec-dot size-2 rounded-full bg-bad" />
            <span class="num text-2xl font-semibold" :class="mic.reading.value ? 'text-ink' : 'text-muted/40'">{{ sungName }}</span>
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
          </div>
        </div>
        <div class="mt-4 flex flex-wrap gap-1.5">
          <span
            v-for="(r, i) in results"
            :key="i"
            class="rounded-full px-3 py-1 text-xs tabular-nums"
            :class="r.status === 'hit' ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad'"
          >
            {{ solfegeOf(round!.melody[i]!, round!.key) }}
            {{ r.status === "miss" ? "未唱" : centsText(r.cents) }}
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
        <button v-if="phase === 'done'" class="btn btn-ghost px-3" title="听原旋律" @click="playMelody">
          <Headphones class="size-4" /><span class="hidden sm:inline">原旋律</span>
        </button>
      </template>
      <template #primary>
        <NextButton v-if="phase === 'idle'" hotkey="↵" @click="newMelody"><Play class="size-4" />来一条旋律</NextButton>
        <NextButton v-else-if="phase === 'ready'" hotkey="↵" @click="startSinging"><Mic class="size-4" />开始演唱</NextButton>
        <button v-else-if="phase === 'singing'" class="btn btn-secondary" @click="abort">
          <Square class="size-4" />停止<span class="kbd ml-1 hidden sm:inline-flex">Esc</span>
        </button>
        <NextButton v-else hotkey="↵" @click="newMelody">下一条<ArrowRight class="size-4" /></NextButton>
      </template>
    </PracticeCard>
  </div>
</template>

<style scoped>
.rec-dot { animation: blink 1.2s steps(2, start) infinite; }
@keyframes blink { to { opacity: 0.25; } }
</style>
