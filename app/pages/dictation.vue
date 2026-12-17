<script setup lang="ts">
import { PenLine, Play, RotateCw, Delete, Check, ArrowRight, Music2 } from "@lucide/vue";

useHead({ title: "旋律听写 · 练耳" });

const TEMPOS = [
  { value: "slow", label: "慢", beat: 0.9 },
  { value: "mid", label: "中", beat: 0.65 },
  { value: "fast", label: "快", beat: 0.48 },
] as const;

const settings = useLocalState("dictation.settings", {
  key: "C",
  length: 4,
  tempo: "mid" as (typeof TEMPOS)[number]["value"],
  range: "mid" as RangeId,
  rhythm: "varied" as RhythmMode,
  cadence: true,
  /** Times the melody is played, the first one included. */
  plays: 3,
});
const showSettings = ref(false);
const stats = useStats("dictation");
const noteStats = useLocalState("dictation.notes", { total: 0, correct: 0 });

const { play, preload, playing } = usePiano();
onMounted(preload);

interface Round {
  key: KeyDef;
  melody: number[];
  durations: number[];
  barBeats: number;
  beat: number;
  cadence: boolean;
  /** The melody as roll notes, the roll's pitch range and its length in eighth-note columns. */
  answer: RollNote[];
  low: number;
  high: number;
  cols: number;
}
const round = shallowRef<Round | null>(null);
const notes = ref<RollNote[]>([]);
/** Earlier states of the roll, for undo. */
const history = ref<RollNote[][]>([]);
const checked = ref(false);
/** Plays of the melody left in this round. */
const playsLeft = ref(0);
/** idle → input → checked → (next) input … */
const phase = computed(() => (!round.value ? "idle" : checked.value ? "checked" : "input"));
const session = reactive({ total: 0, perfect: 0 });
const guard = useInputGuard();

const key = computed(() => round.value?.key ?? keyById(settings.value.key));
/** Pitch rows of the roll: the round's melody range, or the chosen range before the first round. */
const rollRange = computed(() => round.value ?? rangeOf(key.value, settings.value.range));

function phrase(r: Round, withCadence: boolean) {
  const notes: ScheduledNote[] = [];
  let t = 0;
  if (withCadence) {
    const t0 = tonicMidi(r.key);
    for (const i of tonicTriad(r.key)) notes.push({ midi: t0 + i - 12, offset: 0, duration: 1.1 });
    t = 1.5;
  }
  const { starts } = onsets(r.durations);
  r.melody.forEach((midi, i) => notes.push({ midi, offset: t + starts[i]! * r.beat, duration: r.durations[i]! * r.beat * 0.95 }));
  return notes;
}

/** Set by the first drawn note (undo doesn't clear it): from then on the melody can't be heard again until submitted. */
const answering = ref(false);
const canReplay = computed(() => !!round.value && !playing.value && (phase.value !== "input" || (!answering.value && playsLeft.value > 0)));

/** Plays the melody again, using up one of the round's plays (free once checked). */
function replay() {
  if (!canReplay.value) return;
  if (!checked.value) {
    playsLeft.value--;
  }
  play(phrase(round.value, false));
}

/** Tonic chord on its own, as a reference that can be heard any time. */
function playCadence() {
  if (!round.value) return;
  const t0 = tonicMidi(round.value.key);
  play(tonicTriad(round.value.key).map((i) => ({ midi: t0 + i - 12, offset: 0, duration: 1.1 })));
}

function next() {
  if (phase.value === "input" || guard.blocked()) return;
  guard.arm();
  const k = resolveKey(settings.value.key);
  const range = rangeOf(k, settings.value.range);
  const barBeats = settings.value.rhythm === "varied" ? pick([3, 4]) : 4;
  const melody = generateMelody(k, { length: settings.value.length, low: range.low, high: range.high, maxLeap: range.leap });
  const durations = generateRhythm(settings.value.length, barBeats, settings.value.rhythm);
  const r: Round = {
    key: k,
    melody,
    durations,
    barBeats,
    beat: TEMPOS.find((x) => x.value === settings.value.tempo)!.beat,
    cadence: settings.value.cadence,
    answer: melodyToRoll(melody, durations),
    low: range.low,
    high: range.high,
    cols: onsets(durations).total * 2,
  };
  round.value = r;
  checked.value = false;
  notes.value = [];
  history.value = [];
  playsLeft.value = settings.value.plays - 1;
  answering.value = false;
  play(phrase(r, r.cadence));
}

/** Draw a note; anything it overlaps is replaced (the melody is one line). */
function addNote(n: RollNote) {
  if (phase.value !== "input") return;
  history.value.push(notes.value);
  notes.value = [...notes.value.filter((x) => x.end <= n.start || x.start >= n.end), n].sort((a, b) => a.start - b.start);
  answering.value = true;
}

function removeNote(i: number) {
  if (phase.value !== "input") return;
  history.value.push(notes.value);
  notes.value = notes.value.filter((_, j) => j !== i);
}

function undo() {
  if (phase.value === "input" && history.value.length) notes.value = history.value.pop()!;
}

function sound(midi: number) {
  play([{ midi, offset: 0, duration: 0.6 }], { exclusive: false });
}

const same = (a: RollNote, b: RollNote) => a.midi === b.midi && a.start === b.start && a.end === b.end;

/** A drawn note is right when the answer has the same pitch, onset and length. */
const result = computed(() => {
  const r = round.value;
  if (!checked.value || !r) return null;
  return {
    good: notes.value.map((n) => r.answer.some((a) => same(a, n))),
    missed: r.answer.filter((a) => !notes.value.some((n) => same(a, n))),
  };
});

function submit() {
  const r = round.value;
  if (!r || checked.value || !notes.value.length || guard.blocked()) return;
  guard.arm();
  checked.value = true;
  const res = result.value!;
  const hit = r.answer.length - res.missed.length;
  noteStats.value.total += r.answer.length;
  noteStats.value.correct += hit;
  const perfect = !res.missed.length && res.good.every(Boolean);
  stats.record(r.key.id, perfect);
  session.total++;
  if (perfect) session.perfect++;
}

const sessionText = computed(() => (session.total ? `本次 ${session.perfect}/${session.total} 段全对` : ""));

const score = computed(() => {
  const r = round.value;
  const res = result.value;
  if (!r || !res) return null;
  const hit = r.answer.length - res.missed.length;
  return { hit, total: r.answer.length, perfect: !res.missed.length && res.good.every(Boolean) };
});

/** Before checking the staff shows only the key, time and bars; afterwards the answer. */
const staffAbc = computed(() => {
  const r = round.value;
  if (!r) return emptyBarsAbc(key.value, 4, 2);
  if (!checked.value) return emptyBarsAbc(r.key, r.barBeats, r.cols / 2 / r.barBeats);
  return melodyToAbc(r.melody, r.key, { solfege: true, durations: r.durations, barBeats: r.barBeats });
});
const staffMarks = computed(() => {
  const r = round.value;
  const res = result.value;
  if (!r || !res) return {};
  return Object.fromEntries(r.answer.map((a, i) => [i, res.missed.includes(a) ? "bad" : "good"])) as Record<number, NoteMark>;
});

const summary = computed(() => {
  const t = TEMPOS.find((x) => x.value === settings.value.tempo)!.label;
  const range = RANGES.find((x) => x.id === settings.value.range)!.label;
  return `${keyLabel(settings.value.key)} · ${settings.value.length} 个音 · 音域${range}${settings.value.rhythm === "varied" ? " · 节奏变化" : ""} · 速度${t} · 听 ${settings.value.plays} 遍`;
});



useHotkeys((e) => {
  if (e.key === " ") {
    e.preventDefault();
    round.value ? replay() : next();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (phase.value === "input") submit();
    else next();
  } else if (e.key === "Backspace") {
    e.preventDefault();
    undo();
  }
});
</script>

<template>
  <div class="space-y-6">
    <PageHeader :icon="PenLine" eyebrow="Dictation" title="旋律听写">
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
          <SettingRow label="播放">
            <ChipGroup v-model="settings.plays" :options="[1, 2, 3, 5].map((n) => ({ value: n, label: `${n} 遍` }))" />
          </SettingRow>
          <SettingRow label="提示">
            <ToggleSwitch v-model="settings.cadence" label="先播放主和弦" />
          </SettingRow>
    
        </SettingsSheet>
      </template>
    </PageHeader>

    <PracticeCard :context="summary" :session="sessionText" :live="phase === 'input'">
      <!-- Key, time and empty bars while answering; the answer once checked. -->
      <StaffView :abc="staffAbc" :marks="staffMarks" />
      <div class="mt-1 flex h-6 items-center justify-center text-sm font-medium">
        <span v-if="score" :class="score.perfect ? 'text-good' : 'text-muted'">
          {{ score.perfect ? "全部正确" : `对了 ${score.hit} / ${score.total}` }}
        </span>
      </div>
      <PianoRoll
        class="mt-3"
        :key-def="key"
        :low="rollRange.low"
        :high="rollRange.high"
        :cols="round?.cols ?? 16"
        :bar-beats="round?.barBeats ?? 4"
        :notes="notes"
        :disabled="phase !== 'input'"
        :result="result"
        @add="addNote"
        @remove="removeNote"
        @sound="sound"
      />

      <template #secondary>
        <button class="btn btn-ghost px-3" :disabled="!round" title="主和弦" @click="playCadence">
          <Music2 class="size-4" /><span class="hidden sm:inline">主和弦</span>
        </button>
        <button class="btn btn-ghost px-3" :disabled="!canReplay" @click="replay">
          <RotateCw class="size-4" />重听
          <span class="num inline-flex w-3 justify-center text-xs" :class="(phase !== 'input' || answering) && 'invisible'">{{ playsLeft }}</span>
          <span class="kbd ml-1 hidden sm:inline-flex">空格</span>
        </button>
        <button class="btn btn-ghost px-3" :disabled="phase !== 'input' || !history.length" @click="undo">
          <Delete class="size-4" />撤销<span class="kbd ml-1 hidden sm:inline-flex">⌫</span>
        </button>
      </template>
      <template #primary>
        <NextButton v-if="phase === 'idle'" hotkey="↵" @click="next"><Play class="size-4" />开始</NextButton>
        <NextButton v-else-if="phase === 'input'" :disabled="!notes.length" hotkey="↵" @click="submit"><Check class="size-4" />提交</NextButton>
        <NextButton v-else hotkey="↵" @click="next">下一段<ArrowRight class="size-4" /></NextButton>
      </template>

    </PracticeCard>
  </div>
</template>
