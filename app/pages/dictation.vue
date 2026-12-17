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
  firstGiven: true,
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
  low: number;
  high: number;
  beat: number;
  cadence: boolean;
}
const round = shallowRef<Round | null>(null);
const input = ref<number[]>([]);
const checked = ref(false);
/** Plays of the melody left in this round. */
const playsLeft = ref(0);
/** idle → input → checked → (next) input … */
const phase = computed(() => (!round.value ? "idle" : checked.value ? "checked" : "input"));
const session = reactive({ total: 0, perfect: 0 });
const guard = useInputGuard();

const key = computed(() => round.value?.key ?? keyById(settings.value.key));
const tonic = computed(() => tonicMidi(key.value));
// The keyboard always spans at least an octave and a half around the tonic, and the whole melody range.
const low = computed(() => Math.min(tonic.value - 5, round.value?.low ?? Infinity));
const high = computed(() => Math.max(tonic.value + 12, round.value?.high ?? -Infinity));
const given = computed(() => (round.value && settings.value.firstGiven ? 1 : 0));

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

/** Set by the first entered note (undo doesn't clear it): from then on the melody can't be heard again until submitted. */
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
  const r: Round = {
    key: k,
    melody: generateMelody(k, { length: settings.value.length, low: range.low, high: range.high, maxLeap: range.leap }),
    durations: generateRhythm(settings.value.length, barBeats, settings.value.rhythm),
    barBeats,
    low: range.low,
    high: range.high,
    beat: TEMPOS.find((x) => x.value === settings.value.tempo)!.beat,
    cadence: settings.value.cadence,
  };
  round.value = r;
  checked.value = false;
  input.value = settings.value.firstGiven ? [r.melody[0]!] : [];
  playsLeft.value = settings.value.plays - 1;
  answering.value = false;
  play(phrase(r, r.cadence));
}

function addNote(midi: number) {
  if (!round.value || checked.value) return;
  if (input.value.length < round.value.melody.length) {
    input.value.push(midi);
    answering.value = true;
  }
}

/** On-screen keyboard: sound the note, then record it. */
function press(midi: number) {
  play([{ midi, offset: 0, duration: 0.8 }], { exclusive: false });
  addNote(midi);
}

// MIDI keyboard: the note is already sounded by the MIDI thru, just record it.
const midi = useMidi();
midi.onNote((note) => addNote(note));

function undo() {
  if (checked.value) return;
  if (input.value.length > given.value) input.value.pop();
}

const full = computed(() => !!round.value && input.value.length === round.value.melody.length);

const results = computed(() => {
  if (!checked.value || !round.value) return [];
  return input.value.map((m, i) => m === round.value!.melody[i]);
});

function submit() {
  if (!full.value || checked.value || !round.value || guard.blocked()) return;
  guard.arm();
  checked.value = true;
  // The given first note doesn't count.
  const scored = results.value.slice(given.value);
  noteStats.value.total += scored.length;
  noteStats.value.correct += scored.filter(Boolean).length;
  const perfect = results.value.every(Boolean);
  stats.record(round.value.key.id, perfect);
  session.total++;
  if (perfect) session.perfect++;
}

const sessionText = computed(() => (session.total ? `本次 ${session.perfect}/${session.total} 段全对` : ""));

const allCorrect = computed(() => checked.value && results.value.every(Boolean));

const inputAbc = computed(() =>
  melodyToAbc(input.value, key.value, {
    placeholders: (round.value?.melody.length ?? settings.value.length) - input.value.length,
    durations: round.value?.durations,
    barBeats: round.value?.barBeats,
  }),
);
const total = computed(() => round.value?.melody.length ?? settings.value.length);
/** Before the first round the staff shows only empty answer slots. */
const ghostMarks = computed(() => Object.fromEntries(Array.from({ length: total.value }, (_, i) => [i, "ghost" as NoteMark])));
const inputMarks = computed(() => {
  const marks: Record<number, NoteMark> = {};
  if (checked.value) results.value.forEach((ok, i) => (marks[i] = ok ? "good" : "bad"));
  else if (given.value) marks[0] = "dim";
  // Remaining answer slots are drawn as faded placeholder notes; the next one pulses.
  const total = round.value?.melody.length ?? settings.value.length;
  for (let i = input.value.length; i < total; i++) marks[i] = i === input.value.length ? "next" : "ghost";
  return marks;
});
const answerAbc = computed(() => {
  const r = round.value;
  return r ? melodyToAbc(r.melody, r.key, { solfege: true, durations: r.durations, barBeats: r.barBeats }) : "";
});

const keyMarks = computed(() => {
  const marks: Record<number, KeyMark> = {};
  for (const t of [tonic.value - 12, tonic.value, tonic.value + 12]) if (t >= low.value && t <= high.value) marks[t] = "hint";
  return marks;
});
const keyLabels = computed(() => {
  const name = key.value.mode === "minor" ? "la" : "do";
  const labels: Record<number, string> = {};
  for (const t of [tonic.value - 12, tonic.value, tonic.value + 12]) if (t >= low.value && t <= high.value) labels[t] = name;
  return labels;
});

const summary = computed(() => {
  const t = TEMPOS.find((x) => x.value === settings.value.tempo)!.label;
  const range = RANGES.find((x) => x.id === settings.value.range)!.label;
  return `${keyLabel(settings.value.key)} · ${settings.value.length} 个音 · 音域${range}${settings.value.rhythm === "varied" ? " · 节奏变化" : ""} · 速度${t} · 听 ${settings.value.plays} 遍${settings.value.firstGiven ? " · 给出首音" : ""}`;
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
            <ToggleSwitch v-model="settings.firstGiven" label="给出第一个音" />
            <ToggleSwitch v-model="settings.cadence" label="先播放主和弦" class="sm:ml-4" />
          </SettingRow>
    
        </SettingsSheet>
      </template>
    </PageHeader>

    <!-- The answer is laid over the keyboard after submitting, so nothing below ever moves. -->
    <PracticeCard :context="summary" :session="sessionText" :live="phase === 'input'">
      <StaffView :abc="inputAbc" :marks="round ? inputMarks : ghostMarks" />

      <template #secondary>
        <button class="btn btn-ghost px-3" :disabled="!round" title="主和弦" @click="playCadence">
          <Music2 class="size-4" /><span class="hidden sm:inline">主和弦</span>
        </button>
        <button class="btn btn-ghost px-3" :disabled="!canReplay" @click="replay">
          <RotateCw class="size-4" />重听
          <span class="num inline-flex w-3 justify-center text-xs" :class="(phase !== 'input' || answering) && 'invisible'">{{ playsLeft }}</span>
          <span class="kbd ml-1 hidden sm:inline-flex">空格</span>
        </button>
        <button class="btn btn-ghost px-3" :disabled="phase !== 'input' || input.length <= given" @click="undo">
          <Delete class="size-4" />撤销<span class="kbd ml-1 hidden sm:inline-flex">⌫</span>
        </button>
      </template>
      <template #primary>
        <NextButton v-if="phase === 'idle'" hotkey="↵" @click="next"><Play class="size-4" />开始</NextButton>
        <NextButton v-else-if="phase === 'input'" :disabled="!full" hotkey="↵" @click="submit"><Check class="size-4" />提交</NextButton>
        <NextButton v-else hotkey="↵" @click="next">下一段<ArrowRight class="size-4" /></NextButton>
      </template>

      <template #footer>
        <div class="relative px-3 pb-3 sm:px-5 sm:pb-5">
          <PianoKeyboard :low="low" :high="high" :marks="keyMarks" :labels="keyLabels" @press="press" />
          <Transition name="fade">
            <div
              v-if="checked && round"
              class="absolute inset-x-3 top-0 bottom-3 z-10 flex flex-col overflow-auto rounded-b-xl p-4 sm:inset-x-5 sm:bottom-5"
              :class="allCorrect ? 'bg-good-soft' : 'bg-canvas'"
            >
              <div class="flex items-center justify-between">
                <div class="label" :class="allCorrect && '!text-good'">
                  {{ allCorrect ? "全部正确！" : `正确答案 · 对了 ${results.filter(Boolean).length} / ${results.length}` }}
                </div>
                <button class="btn btn-ghost -my-1 h-8 px-3 text-xs" @click="replay"><Play class="size-3.5" />播放</button>
              </div>
              <StaffView v-if="!allCorrect" :abc="answerAbc" :scale="1.15" class="mt-1" />
              <div v-else class="grid flex-1 place-items-center text-good"><Check class="size-12" :stroke-width="2.5" /></div>
            </div>
          </Transition>
        </div>
      </template>
    </PracticeCard>
  </div>
</template>
