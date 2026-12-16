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
  firstGiven: true,
  cadence: true,
});
const showSettings = ref(false);
const stats = useStats("dictation");
const noteStats = useLocalState("dictation.notes", { total: 0, correct: 0 });

const { play, preload, playing } = usePiano();
onMounted(preload);

interface Round {
  key: KeyDef;
  melody: number[];
  beat: number;
  cadence: boolean;
}
const round = shallowRef<Round | null>(null);
const input = ref<number[]>([]);
const checked = ref(false);

const key = computed(() => round.value?.key ?? keyById(settings.value.key));
const tonic = computed(() => tonicMidi(key.value));
const low = computed(() => tonic.value - 5);
const high = computed(() => tonic.value + 12);
const given = computed(() => (round.value && settings.value.firstGiven ? 1 : 0));

function phrase(r: Round, withCadence: boolean) {
  const notes: ScheduledNote[] = [];
  let t = 0;
  if (withCadence) {
    const t0 = tonicMidi(r.key);
    for (const i of [0, 4, 7]) notes.push({ midi: t0 + i - 12, offset: 0, duration: 1.1 });
    t = 1.5;
  }
  r.melody.forEach((midi, i) => notes.push({ midi, offset: t + i * r.beat, duration: r.beat * 0.95 }));
  return notes;
}

function replay(withCadence = round.value?.cadence ?? false) {
  if (round.value) play(phrase(round.value, withCadence));
}

function next() {
  const k = keyById(settings.value.key);
  const t = tonicMidi(k);
  const r: Round = {
    key: k,
    melody: generateMelody(k, { length: settings.value.length, low: t - 5, high: t + 12 }),
    beat: TEMPOS.find((x) => x.value === settings.value.tempo)!.beat,
    cadence: settings.value.cadence,
  };
  round.value = r;
  checked.value = false;
  input.value = settings.value.firstGiven ? [r.melody[0]!] : [];
  play(phrase(r, r.cadence));
}

function addNote(midi: number) {
  if (!round.value || checked.value) return;
  if (input.value.length < round.value.melody.length) input.value.push(midi);
}

/** On-screen keyboard: sound the note, then record it. */
function press(midi: number) {
  play([{ midi, offset: 0, duration: 0.8 }], { exclusive: false });
  addNote(midi);
}

// MIDI keyboard: the note is already sounded by the MIDI thru, just record it.
const midi = useMidi();
midi.onNote((note) => addNote(note));
const midiConnected = computed(() => midi.status.value === "on" && midi.devices.value.length > 0);

function undo() {
  if (checked.value) return;
  if (input.value.length > given.value) input.value.pop();
}

function clear() {
  if (checked.value) return;
  input.value = input.value.slice(0, given.value);
}

const full = computed(() => !!round.value && input.value.length === round.value.melody.length);

const results = computed(() => {
  if (!checked.value || !round.value) return [];
  return input.value.map((m, i) => m === round.value!.melody[i]);
});

function submit() {
  if (!full.value || checked.value || !round.value) return;
  checked.value = true;
  // The given first note doesn't count.
  const scored = results.value.slice(given.value);
  noteStats.value.total += scored.length;
  noteStats.value.correct += scored.filter(Boolean).length;
  stats.record(round.value.key.id, results.value.every(Boolean));
}

const allCorrect = computed(() => checked.value && results.value.every(Boolean));

const inputAbc = computed(() =>
  melodyToAbc(input.value, key.value, { placeholders: (round.value?.melody.length ?? settings.value.length) - input.value.length }),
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
const answerAbc = computed(() => (round.value ? melodyToAbc(round.value.melody, round.value.key, { solfege: true }) : ""));

const keyMarks = computed(() => {
  const marks: Record<number, KeyMark> = {};
  marks[tonic.value] = "hint";
  marks[tonic.value + 12] = "hint";
  return marks;
});
const keyLabels = computed(() => ({ [tonic.value]: "do", [tonic.value + 12]: "do" }));

const summary = computed(() => {
  const t = TEMPOS.find((x) => x.value === settings.value.tempo)!.label;
  return `${keyById(settings.value.key).name} 大调 · ${settings.value.length} 个音 · 速度${t}${settings.value.firstGiven ? " · 给出首音" : ""}`;
});

const noteAccuracyValue = computed(() =>
  noteStats.value.total ? Math.round((noteStats.value.correct / noteStats.value.total) * 100) : null,
);

function resetAll() {
  stats.reset();
  noteStats.value = { total: 0, correct: 0 };
}

useHotkeys((e) => {
  if (e.key === " ") {
    e.preventDefault();
    round.value ? replay() : next();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (!round.value || checked.value) next();
    else submit();
  } else if (e.key === "Backspace") {
    e.preventDefault();
    undo();
  }
});
</script>

<template>
  <div class="space-y-6">
    <PageHeader :icon="PenLine" eyebrow="Dictation" title="旋律听写" description="先听主和弦定调，再听一段短旋律，在下方键盘上把它弹出来。" />

    <SettingsPanel v-model:open="showSettings" :summary="summary" :note="round && !checked ? '修改的设置会从下一段旋律开始生效。' : undefined">
      <SettingRow label="调">
        <ChipGroup v-model="settings.key" :options="KEYS.map((k) => ({ value: k.id, label: `${k.name} 大调` }))" />
      </SettingRow>
      <SettingRow label="长度">
        <ChipGroup v-model="settings.length" :options="[3, 4, 5, 6, 8].map((n) => ({ value: n, label: `${n} 个音` }))" />
      </SettingRow>
      <SettingRow label="速度">
        <ChipGroup v-model="settings.tempo" :options="TEMPOS.map((t) => ({ value: t.value, label: t.label }))" />
      </SettingRow>
      <SettingRow label="提示">
        <ToggleSwitch v-model="settings.firstGiven" label="给出第一个音" />
        <ToggleSwitch v-model="settings.cadence" label="先播放主和弦" class="sm:ml-4" />
      </SettingRow>
    </SettingsPanel>

    <!--
      Idle and in-round states share one layout (staff with placeholder slots, progress, action row),
      and the answer is laid over the keyboard, so nothing below ever moves.
    -->
    <section class="card overflow-hidden" :class="round && !checked && 'is-live'">
      <!-- Sits in the top padding so it never pushes content -->
      <PianoStatus class="pointer-events-none absolute inset-x-0 top-1 text-center" />
      <div class="space-y-5 p-5 sm:p-6">
        <div class="flex flex-wrap items-center gap-2">
          <span class="pill"><span class="size-1.5 rounded-full" :class="playing ? 'bg-accent' : 'bg-line-strong'" />{{ key.name }} 大调 · {{ total }} 个音</span>
          <span v-if="midiConnected" class="pill text-good" title="可以直接用 MIDI 键盘弹奏输入"><span class="size-1.5 rounded-full bg-good" />MIDI</span>
          <div class="ml-auto flex gap-2">
            <button class="btn btn-ghost px-3" title="播放主和弦与旋律" :disabled="!round" @click="replay(true)"><Music2 class="size-4" /><span class="hidden sm:inline">主和弦</span></button>
            <button class="btn btn-secondary px-3" :disabled="!round" @click="replay(false)"><RotateCw class="size-4" />重听<span class="kbd ml-1 hidden sm:inline-flex">空格</span></button>
          </div>
        </div>

        <div>
          <div class="label mb-2">{{ !round ? `先响起主和弦，随后是一段 ${total} 个音的旋律` : checked ? "你的答案" : "你的输入" }}</div>
          <StaffView :abc="inputAbc" :marks="round ? inputMarks : ghostMarks" />
          <div class="mt-3 flex items-center justify-center gap-1.5">
            <span
              v-for="i in total"
              :key="i"
              class="h-1.5 w-8 rounded-full transition-colors"
              :class="
                checked ? (results[i - 1] ? 'bg-good' : 'bg-bad')
                : round && i <= input.length ? 'bg-accent' : 'bg-canvas'
              "
            />
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex gap-2">
            <button class="btn btn-ghost px-3" :disabled="!round || checked || input.length <= given" @click="undo">
              <Delete class="size-4" />撤销<span class="kbd ml-1 hidden sm:inline-flex">⌫</span>
            </button>
            <button class="btn btn-ghost px-3" :disabled="!round || checked || input.length <= given" @click="clear">清空</button>
          </div>
          <button v-if="!round" class="btn btn-primary" @click="next">
            <Play class="size-4" />开始<span class="kbd ml-1 hidden sm:inline-flex">空格</span>
          </button>
          <button v-else-if="!checked" class="btn btn-primary" :disabled="!full" @click="submit">
            <Check class="size-4" />提交<span class="kbd ml-1 hidden sm:inline-flex">↵</span>
          </button>
          <button v-else class="btn btn-primary" @click="next">
            下一段<ArrowRight class="size-4" /><span class="kbd ml-1 hidden sm:inline-flex">↵</span>
          </button>
        </div>
      </div>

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
              <button class="btn btn-ghost -my-1 h-8 px-3 text-xs" @click="replay(false)"><Play class="size-3.5" />播放</button>
            </div>
            <StaffView v-if="!allCorrect" :abc="answerAbc" :scale="1.15" class="mt-1" />
            <div v-else class="grid flex-1 place-items-center text-good"><Check class="size-12" :stroke-width="2.5" /></div>
          </div>
        </Transition>
      </div>
    </section>

    <StatsPanel
      :ring="noteAccuracyValue"
      ring-label="音符正确率"
      :items="[
        { label: '已完成旋律', value: stats.state.value.total },
        { label: '全对率', value: stats.accuracy.value === null ? '—' : `${stats.accuracy.value}%` },
        { label: '最佳连对', value: stats.state.value.bestStreak },
      ]"
      breakdown-title="各调全对率"
      :breakdown="KEYS.map((k) => ({ label: `${k.name} 大调`, value: stats.accuracyOf(k.id) }))"
      @reset="resetAll"
    />
  </div>
</template>
