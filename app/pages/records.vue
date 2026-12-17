<script setup lang="ts">
import { ChartNoAxesColumn } from "@lucide/vue";

useHead({ title: "记录 · 练耳" });

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
const mod = (key: string) => MODULES.find((m) => m.statsKey === key)!;

const intervals = useStats("intervals");
const chords = useStats("chords");
const dictation = useStats("dictation");
const dictationNotes = useLocalState("dictation.notes", { total: 0, correct: 0 });
const sing = useStats("sing");
const singCents = useLocalState("sing.extra", { sumCents: 0, notes: 0 });

const keyRows = (s: ReturnType<typeof useStats>) =>
  KEYS.map((k) => ({ label: `${k.name} 大调`, value: s.accuracyOf(k.id), count: s.countOf(k.id) }));

const sections = computed(() => [
  {
    m: mod("intervals"),
    figures: [
      { label: "正确率", value: pct(intervals.accuracy.value) },
      { label: "已答", value: intervals.state.value.total },
      { label: "最佳连对", value: intervals.state.value.bestStreak },
    ],
    rows: INTERVALS.map((i) => ({ label: i.name, value: intervals.accuracyOf(String(i.semitones)), count: intervals.countOf(String(i.semitones)) })),
    rowsTitle: "各音程正确率",
    reset: () => intervals.reset(),
  },
  {
    m: mod("chords"),
    figures: [
      { label: "正确率", value: pct(chords.accuracy.value) },
      { label: "已答", value: chords.state.value.total },
      { label: "最佳连对", value: chords.state.value.bestStreak },
    ],
    rows: CHORDS.map((c) => ({ label: c.name.replace("和弦", ""), value: chords.accuracyOf(c.id), count: chords.countOf(c.id) })),
    rowsTitle: "各和弦正确率",
    reset: () => chords.reset(),
  },
  {
    m: mod("dictation"),
    figures: [
      {
        label: "音符正确率",
        value: pct(dictationNotes.value.total ? Math.round((dictationNotes.value.correct / dictationNotes.value.total) * 100) : null),
      },
      { label: "全对率", value: pct(dictation.accuracy.value) },
      { label: "已完成", value: dictation.state.value.total },
    ],
    rows: keyRows(dictation),
    rowsTitle: "各调全对率",
    reset: () => {
      dictation.reset();
      dictationNotes.value = { total: 0, correct: 0 };
    },
  },
  {
    m: mod("sing"),
    figures: [
      { label: "完整唱准率", value: pct(sing.accuracy.value) },
      { label: "平均偏差", value: singCents.value.notes ? `${Math.round(singCents.value.sumCents / singCents.value.notes)}¢` : "—" },
      { label: "已唱", value: sing.state.value.total },
    ],
    rows: keyRows(sing),
    rowsTitle: "各调完整唱准率",
    reset: () => {
      sing.reset();
      singCents.value = { sumCents: 0, notes: 0 };
    },
  },
]);
</script>

<template>
  <div class="space-y-6">
    <PageHeader :icon="ChartNoAxesColumn" eyebrow="Records" title="记录" />

    <section class="card p-5 sm:p-6">
      <h2 class="label mb-4">过去一年</h2>
      <ActivityHeatmap />
    </section>

    <div class="grid gap-4 lg:grid-cols-2">
      <StatsPanel
        v-for="s in sections"
        :key="s.m.to"
        :title="s.m.title"
        :icon="s.m.icon"
        :tone="s.m.tone"
        :to="s.m.to"
        :figures="s.figures"
        :rows="s.rows"
        :rows-title="s.rowsTitle"
        @reset="s.reset"
      />
    </div>
  </div>
</template>
