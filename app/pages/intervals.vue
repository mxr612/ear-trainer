<script setup lang="ts">
import { ArrowUpDown } from "@lucide/vue";

useHead({ title: "音程听辨 · 练耳" });

const settings = useLocalState("intervals.settings", {
  enabled: [3, 4, 5, 7, 12] as number[],
  modes: ["asc"] as IntervalMode[],
  autoNext: true,
});
const showSettings = ref(false);
const stats = useStats("intervals");

interface Question {
  root: number;
  semitones: number;
  mode: IntervalMode;
}

const enabled = computed(() => INTERVALS.filter((i) => settings.value.enabled.includes(i.semitones)));
const canStart = computed(() => enabled.value.length >= 2 && settings.value.modes.length > 0);

const top = (q: Question) => (q.mode === "desc" ? q.root - q.semitones : q.root + q.semitones);

const drill = useChoiceDrill<Question>({
  generate() {
    const semitones = pick(settings.value.enabled);
    const mode = pick(settings.value.modes);
    // Keep both notes between C3 (48) and G5 (79).
    const root = mode === "desc" ? randInt(48 + semitones, 79) : randInt(48, 79 - semitones);
    return { root, semitones, mode };
  },
  same: (a, b) => a.root === b.root && a.semitones === b.semitones,
  notesOf(q) {
    if (q.mode === "harmonic") {
      return [
        { midi: q.root, offset: 0, duration: 1.6 },
        { midi: top(q), offset: 0, duration: 1.6 },
      ];
    }
    return [
      { midi: q.root, offset: 0, duration: 0.9 },
      { midi: top(q), offset: 0.9, duration: 1.2 },
    ];
  },
  answerOf: (q) => String(q.semitones),
  stats,
  autoNext: () => settings.value.autoNext,
  canStart: () => canStart.value,
});
const { question, solved, phase, next, replay, choose } = drill;

const choices = computed(() => enabled.value.map((i) => ({ id: String(i.semitones), label: i.name, sub: i.short })));

// The current question may not fit the new settings, so start over when they change.
watch(() => JSON.stringify([settings.value.enabled, settings.value.modes]), () => drill.reset());

const summary = computed(() => {
  const names = enabled.value.length === INTERVALS.length ? "全部音程" : enabled.value.map((i) => i.short).join(" ");
  const modes = INTERVAL_MODES.filter((m) => settings.value.modes.includes(m.id)).map((m) => m.name).join("/");
  return `${names} · ${modes}`;
});

const modeName = (m: IntervalMode) => INTERVAL_MODES.find((x) => x.id === m)!.name;
const solvedName = computed(() => INTERVALS.find((i) => String(i.semitones) === solved.value)?.name);

useHotkeys((e) => {
  if (e.key === " ") {
    e.preventDefault();
    phase.value === "idle" ? next() : replay();
  } else if (e.key === "Enter") {
    e.preventDefault();
    next();
  } else {
    const target = choices.value[ANSWER_KEYS.indexOf(e.key)];
    if (target) choose(target.id);
  }
});
</script>

<template>
  <div class="space-y-6">
    <PageHeader :icon="ArrowUpDown" eyebrow="Intervals" title="音程听辨">
      <template #actions>
        <SettingsSheet v-model:open="showSettings">
          <SettingRow label="快速选择">
            <button
              v-for="p in INTERVAL_PRESETS"
              :key="p.name"
              class="chip"
              :aria-pressed="p.values.length === settings.enabled.length && p.values.every((v) => settings.enabled.includes(v))"
              @click="settings.enabled = [...p.values]"
            >
              {{ p.name }}
            </button>
          </SettingRow>
          <SettingRow label="音程">
            <ChipGroup
              v-model="settings.enabled"
              multiple
              :min="2"
              :options="INTERVALS.map((i) => ({ value: i.semitones, label: i.name }))"
            />
          </SettingRow>
          <SettingRow label="方向">
            <ChipGroup v-model="settings.modes" multiple :min="1" :options="INTERVAL_MODES.map((m) => ({ value: m.id, label: m.name }))" />
          </SettingRow>
          <SettingRow label="节奏">
            <ToggleSwitch v-model="settings.autoNext" label="答对后自动进入下一题" />
          </SettingRow>
        </SettingsSheet>
      </template>
    </PageHeader>

    <ChoiceDrill
      :drill="drill"
      :choices="choices"
      :context="summary"
      :streak="stats.streak.value"
      :can-start="canStart"
      :tag="question ? `${modeName(question.mode)}音程` : ''"
      :answer-name="solvedName"
      :detail="question ? `${question.semitones} 个半音` : ''"
      @settings="showSettings = true"
    >
      <template #answers>
        <IntervalRuler
          class="mt-2"
          :enabled="settings.enabled"
          :phase="phase"
          :state-of="drill.stateOf"
          :low="question ? midiToName(Math.min(question.root, top(question))) : ''"
          :high="question ? midiToName(Math.max(question.root, top(question))) : ''"
          :answer="solved === null ? null : Number(solved)"
          @choose="choose"
        />
      </template>
    </ChoiceDrill>

    <StatsPanel
      :figures="[
        { label: '正确率', value: stats.accuracy.value === null ? '—' : `${stats.accuracy.value}%` },
        { label: '已答', value: stats.state.value.total },
        { label: '最佳连对', value: stats.state.value.bestStreak },
      ]"
      :rows="INTERVALS.map((i) => ({ label: i.name, value: stats.accuracyOf(String(i.semitones)), count: stats.countOf(String(i.semitones)) }))"
      rows-title="各音程正确率"
      @reset="stats.reset()"
    />
  </div>
</template>
