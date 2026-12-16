<script setup lang="ts">
useHead({ title: "音程听辨 · 练耳" });

const { status, play, preload } = usePiano();

const settings = useLocalState("intervals.settings", {
  enabled: [3, 4, 5, 7, 12] as number[],
  modes: ["asc"] as IntervalMode[],
  autoNext: true,
});

const stats = useLocalState("intervals.stats", {
  total: 0,
  correct: 0,
  bestStreak: 0,
  /** semitones -> [correct, total] */
  per: {} as Record<number, [number, number]>,
});

const streak = ref(0);
const showSettings = ref(false);

interface Question {
  root: number;
  semitones: number;
  mode: IntervalMode;
}
const question = ref<Question | null>(null);
/** Semitones the user picked for the current question, or null if not answered yet. */
const answer = ref<number | null>(null);
const wrongPicks = ref<number[]>([]);

const enabledIntervals = computed(() =>
  INTERVALS.filter((i) => settings.value.enabled.includes(i.semitones)),
);
const canStart = computed(() => enabledIntervals.value.length >= 2 && settings.value.modes.length > 0);
const accuracy = computed(() =>
  stats.value.total ? Math.round((stats.value.correct / stats.value.total) * 100) : 0,
);

function newQuestion(): Question {
  const semitones = pick(settings.value.enabled);
  const mode = pick(settings.value.modes);
  // Keep both notes between C3 (48) and G5 (79).
  const root = mode === "desc" ? randInt(48 + semitones, 79) : randInt(48, 79 - semitones);
  return { root, semitones, mode };
}

function notesOf(q: Question) {
  const other = q.mode === "desc" ? q.root - q.semitones : q.root + q.semitones;
  if (q.mode === "harmonic") {
    return [
      { midi: q.root, offset: 0, duration: 1.6 },
      { midi: other, offset: 0, duration: 1.6 },
    ];
  }
  return [
    { midi: q.root, offset: 0, duration: 0.9 },
    { midi: other, offset: 0.9, duration: 1.2 },
  ];
}

function replay() {
  if (question.value) play(notesOf(question.value));
}

let autoTimer: ReturnType<typeof setTimeout> | undefined;

async function next() {
  if (!canStart.value) return;
  clearTimeout(autoTimer);
  // Avoid asking the exact same thing twice in a row.
  let q = newQuestion();
  for (let i = 0; i < 5 && question.value && q.semitones === question.value.semitones && q.root === question.value.root; i++) {
    q = newQuestion();
  }
  question.value = q;
  answer.value = null;
  wrongPicks.value = [];
  await play(notesOf(q));
}

function choose(semitones: number) {
  const q = question.value;
  if (!q || answer.value !== null || wrongPicks.value.includes(semitones)) return;

  const correct = semitones === q.semitones;
  const firstTry = wrongPicks.value.length === 0;

  // Only the first attempt counts towards the stats.
  if (firstTry) {
    stats.value.total++;
    const per = (stats.value.per[q.semitones] ??= [0, 0]);
    per[1]++;
    if (correct) {
      stats.value.correct++;
      per[0]++;
      streak.value++;
      stats.value.bestStreak = Math.max(stats.value.bestStreak, streak.value);
    } else {
      streak.value = 0;
    }
  }

  if (correct) {
    answer.value = semitones;
    if (settings.value.autoNext && firstTry) autoTimer = setTimeout(next, 1200);
  } else {
    wrongPicks.value.push(semitones);
    replay();
  }
}

function buttonClass(semitones: number) {
  if (answer.value === semitones) return "border-emerald-500 bg-emerald-50 text-emerald-700";
  if (wrongPicks.value.includes(semitones)) return "border-rose-300 bg-rose-50 text-rose-400 line-through";
  return "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50";
}

function toggle<T>(list: T[], item: T) {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
  else list.push(item);
}

function resetStats() {
  if (!confirm("清空所有练习记录？")) return;
  stats.value = { total: 0, correct: 0, bestStreak: 0, per: {} };
  streak.value = 0;
}

function perAccuracy(semitones: number) {
  const p = stats.value.per[semitones];
  return p && p[1] ? `${Math.round((p[0] / p[1]) * 100)}%` : "—";
}

// Keyboard: Space = replay / start, Enter = next, 1-9,0,-,= = answers in order.
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];
function onKey(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === " ") {
    e.preventDefault();
    question.value ? replay() : next();
  } else if (e.key === "Enter") {
    e.preventDefault();
    next();
  } else {
    const idx = KEYS.indexOf(e.key);
    const target = enabledIntervals.value[idx];
    if (target) choose(target.semitones);
  }
}
onMounted(() => {
  window.addEventListener("keydown", onKey);
  preload();
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  clearTimeout(autoTimer);
});

const revealed = computed(() => {
  const q = question.value;
  if (!q || answer.value === null) return null;
  const other = q.mode === "desc" ? q.root - q.semitones : q.root + q.semitones;
  return `${midiToName(q.root)} → ${midiToName(other)}`;
});
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">音程听辨</h1>
      <button class="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100" @click="showSettings = !showSettings">
        ⚙️ 设置
      </button>
    </div>

    <!-- Settings -->
    <section v-if="showSettings" class="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <div class="mb-2 text-sm font-medium text-slate-700">练习的音程（至少 2 个）</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="i in INTERVALS"
            :key="i.semitones"
            class="rounded-lg border px-3 py-1.5 text-sm transition"
            :class="settings.enabled.includes(i.semitones) ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500'"
            @click="toggle(settings.enabled, i.semitones)"
          >
            {{ i.name }}
          </button>
        </div>
      </div>
      <div>
        <div class="mb-2 text-sm font-medium text-slate-700">方向</div>
        <div class="flex gap-2">
          <button
            v-for="(label, m) in MODE_LABELS"
            :key="m"
            class="rounded-lg border px-3 py-1.5 text-sm transition"
            :class="settings.modes.includes(m) ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500'"
            @click="toggle(settings.modes, m)"
          >
            {{ label }}
          </button>
        </div>
      </div>
      <label class="flex items-center gap-2 text-sm text-slate-700">
        <input v-model="settings.autoNext" type="checkbox" class="accent-indigo-600" />
        答对后自动进入下一题
      </label>
      <p v-if="!canStart" class="text-sm text-rose-600">请至少选择 2 个音程和 1 个方向。</p>
    </section>

    <!-- Player -->
    <section class="rounded-xl border border-slate-200 bg-white p-6 text-center">
      <template v-if="!question">
        <p class="mb-4 text-slate-600">点击开始后会播放两个音，选出它们之间的音程。</p>
        <button
          class="rounded-xl bg-indigo-600 px-6 py-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
          :disabled="!canStart"
          @click="next"
        >
          开始练习
        </button>
      </template>
      <template v-else>
        <div class="mb-1 text-sm text-slate-500">{{ MODE_LABELS[question.mode] }}音程</div>
        <div class="mb-4 h-8 text-xl font-semibold">
          <span v-if="answer !== null" class="text-emerald-600">✓ {{ INTERVALS.find((i) => i.semitones === answer)?.name }}　<span class="text-base font-normal text-slate-500">{{ revealed }}</span></span>
          <span v-else-if="wrongPicks.length" class="text-rose-500">再听一次试试</span>
          <span v-else class="text-slate-400">？</span>
        </div>
        <div class="flex justify-center gap-3">
          <button class="rounded-xl border border-slate-300 px-5 py-2.5 hover:bg-slate-50" @click="replay">🔁 重听 <kbd class="ml-1 text-xs text-slate-400">空格</kbd></button>
          <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-white hover:bg-indigo-700" @click="next">下一题 <kbd class="ml-1 text-xs text-indigo-200">Enter</kbd></button>
        </div>
      </template>
      <p v-if="status === 'loading'" class="mt-4 text-xs text-slate-400">正在加载钢琴音色…</p>
      <p v-else-if="status === 'fallback'" class="mt-4 text-xs text-amber-600">钢琴音色尚未加载完成，暂时使用合成音色。</p>
    </section>

    <!-- Answers -->
    <section class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <button
        v-for="(i, idx) in enabledIntervals"
        :key="i.semitones"
        class="flex items-center justify-between rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed"
        :class="[buttonClass(i.semitones), !question && 'opacity-50']"
        :disabled="!question"
        @click="choose(i.semitones)"
      >
        <span>
          <span class="font-medium">{{ i.name }}</span>
          <span class="ml-1.5 text-xs text-slate-400">{{ i.short }}</span>
        </span>
        <kbd class="text-xs text-slate-400">{{ KEYS[idx] }}</kbd>
      </button>
    </section>

    <!-- Stats -->
    <section class="rounded-xl border border-slate-200 bg-white p-5">
      <div class="mb-4 grid grid-cols-4 gap-4 text-center">
        <div><div class="text-2xl font-bold">{{ stats.total }}</div><div class="text-xs text-slate-500">已答题</div></div>
        <div><div class="text-2xl font-bold">{{ accuracy }}%</div><div class="text-xs text-slate-500">正确率</div></div>
        <div><div class="text-2xl font-bold">{{ streak }}</div><div class="text-xs text-slate-500">当前连对</div></div>
        <div><div class="text-2xl font-bold">{{ stats.bestStreak }}</div><div class="text-xs text-slate-500">最佳连对</div></div>
      </div>
      <div class="grid grid-cols-3 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div v-for="i in INTERVALS" :key="i.semitones" class="flex justify-between text-slate-600">
          <span>{{ i.name }}</span>
          <span class="tabular-nums">{{ perAccuracy(i.semitones) }}</span>
        </div>
      </div>
      <div class="mt-4 text-right">
        <button class="text-xs text-slate-400 hover:text-rose-500" @click="resetStats">清空记录</button>
      </div>
    </section>
  </div>
</template>
