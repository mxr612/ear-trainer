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
const { question, solved, wrongPicks, next, replay, choose, stateOf, status, playing } = drill;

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
    question.value ? replay() : next();
  } else if (e.key === "Enter") {
    e.preventDefault();
    next();
  } else {
    const idx = ANSWER_KEYS.indexOf(e.key);
    const target = enabled.value[idx];
    if (target) choose(String(target.semitones));
  }
});
</script>

<template>
  <div class="space-y-6">
    <PageHeader :icon="ArrowUpDown" eyebrow="Intervals" title="音程听辨" description="先后（或同时）响起两个音，判断它们之间的音程。" />

    <SettingsPanel v-model:open="showSettings" :summary="summary">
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
      <SettingRow label="音程" hint="至少选择 2 个。">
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
    </SettingsPanel>

    <!-- Stage -->
    <DrillStage
      :started="!!question"
      :tag="question ? `${modeName(question.mode)}音程` : ''"
      :solved="solvedName"
      :detail="question ? `${midiToName(question.root)} → ${midiToName(top(question))}` : ''"
      :wrong-count="wrongPicks.length"
      :playing="playing"
      :can-start="canStart"
      :status="status"
      intro="准备好后开始，会先后响起两个音。"
      @start="next"
      @replay="replay"
      @next="next"
    />

    <!-- Answers -->
    <section class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <ChoiceButton
        v-for="(i, idx) in enabled"
        :key="i.semitones"
        :label="i.name"
        :sub="i.short"
        :hotkey="ANSWER_KEYS[idx]"
        :state="stateOf(String(i.semitones))"
        :disabled="!question || !!solved"
        @click="choose(String(i.semitones))"
      />
    </section>

    <StatsPanel
      :ring="stats.accuracy.value"
      ring-label="正确率"
      :items="[
        { label: '已答题', value: stats.state.value.total },
        { label: '当前连对', value: stats.streak.value },
        { label: '最佳连对', value: stats.state.value.bestStreak },
      ]"
      :breakdown="INTERVALS.map((i) => ({ label: i.name, value: stats.accuracyOf(String(i.semitones)) }))"
      @reset="stats.reset()"
    />
  </div>
</template>
