<script setup lang="ts">
import { Layers } from "@lucide/vue";

useHead({ title: "和弦听辨 · 练耳" });

const settings = useLocalState("chords.settings", {
  enabled: ["maj", "min", "dim", "aug"] as string[],
  style: "block" as ChordStyle,
  inversions: false,
  autoNext: true,
});
const showSettings = ref(false);
const stats = useStats("chords");

interface Question {
  bass: number;
  chord: ChordDef;
  inversion: number;
  style: ChordStyle;
}

const enabled = computed(() => CHORDS.filter((c) => settings.value.enabled.includes(c.id)));
const canStart = computed(() => enabled.value.length >= 2);

const pitches = (q: Question) => invert(q.chord.intervals, q.inversion).map((i) => q.bass + i);

const drill = useChoiceDrill<Question>({
  generate() {
    const chord = pick(enabled.value);
    const inversion = settings.value.inversions ? randInt(0, chord.intervals.length - 1) : 0;
    const span = invert(chord.intervals, inversion).at(-1)!;
    // Bass between C3 and the highest note that keeps the top note at or below G5.
    const bass = randInt(48, Math.min(62, 79 - span));
    return { bass, chord, inversion, style: settings.value.style };
  },
  same: (a, b) => a.chord.id === b.chord.id && a.bass === b.bass,
  notesOf(q) {
    const ps = pitches(q);
    const step = 0.42;
    const arp = ps.map((midi, i) => ({ midi, offset: i * step, duration: (ps.length - i) * step + 0.8 }));
    const block = (offset: number) => ps.map((midi) => ({ midi, offset, duration: 1.8 }));
    if (q.style === "block") return block(0);
    if (q.style === "arpeggio") return arp;
    return [...arp, ...block(ps.length * step + 0.9)];
  },
  answerOf: (q) => q.chord.id,
  stats,
  autoNext: () => settings.value.autoNext,
  canStart: () => canStart.value,
});
const { question, solved, phase, next, replay, choose } = drill;

const choices = computed(() => enabled.value.map((c) => ({ id: c.id, label: c.name, sub: c.short })));

// The current question may not fit the new settings, so start over when they change.
watch(() => JSON.stringify([settings.value.enabled, settings.value.style, settings.value.inversions]), () => drill.reset());

const summary = computed(() => {
  const names = enabled.value.length === CHORDS.length ? "全部和弦" : enabled.value.map((c) => c.name.replace("和弦", "")).join(" ");
  const style = CHORD_STYLES.find((s) => s.id === settings.value.style)!.name;
  return `${names} · ${style}${settings.value.inversions ? " · 含转位" : ""}`;
});

const detailText = computed(() => {
  const q = question.value;
  if (!q) return "";
  const names = pitches(q).map((m) => midiToName(m, false)).join(" – ");
  return `${INVERSION_NAMES[q.inversion]} · ${names}`;
});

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
    <PageHeader :icon="Layers" eyebrow="Chords" title="和弦听辨">
      <template #actions>
        <SettingsSheet v-model:open="showSettings">
          <SettingRow label="快速选择">
            <button
              v-for="p in CHORD_PRESETS"
              :key="p.name"
              class="chip"
              :aria-pressed="p.values.length === settings.enabled.length && p.values.every((v) => settings.enabled.includes(v))"
              @click="settings.enabled = [...p.values]"
            >
              {{ p.name }}
            </button>
          </SettingRow>
          <SettingRow label="和弦">
            <ChipGroup v-model="settings.enabled" multiple :min="2" :options="CHORDS.map((c) => ({ value: c.id, label: c.name }))" />
          </SettingRow>
          <SettingRow label="演奏方式">
            <ChipGroup v-model="settings.style" :options="CHORD_STYLES.map((s) => ({ value: s.id, label: s.name }))" />
          </SettingRow>
          <SettingRow label="其他">
            <ToggleSwitch v-model="settings.inversions" label="包含转位" />
            <ToggleSwitch v-model="settings.autoNext" label="答对后自动下一题" class="sm:ml-4" />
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
      :tag="question ? CHORD_STYLES.find((s) => s.id === question!.style)!.name : ''"
      :answer-name="solved ? question?.chord.name : null"
      :detail="detailText"
      result-class="min-h-24"
      @settings="showSettings = true"
    >
      <template #result>
        <ChordStack v-if="question" class="mt-2.5" :chord="question.chord" :inversion="question.inversion" />
      </template>
    </ChoiceDrill>

    <StatsPanel
      :figures="[
        { label: '正确率', value: stats.accuracy.value === null ? '—' : `${stats.accuracy.value}%` },
        { label: '已答', value: stats.state.value.total },
        { label: '最佳连对', value: stats.state.value.bestStreak },
      ]"
      :rows="CHORDS.map((c) => ({ label: c.name.replace('和弦', ''), value: stats.accuracyOf(c.id), count: stats.countOf(c.id) }))"
      rows-title="各和弦正确率"
      @reset="stats.reset()"
    />
  </div>
</template>
