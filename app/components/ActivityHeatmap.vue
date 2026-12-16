<script setup lang="ts">
const WEEKS = 52;
const { days, dayKey } = useActivity();

const grid = computed(() => {
  const today = new Date();
  // Start on the Monday WEEKS-1 weeks ago.
  const start = new Date(today);
  const weekday = (today.getDay() + 6) % 7;
  start.setDate(today.getDate() - weekday - (WEEKS - 1) * 7);
  const cols: { key: string; count: number; future: boolean; today: boolean }[][] = [];
  const todayKey = dayKey(today);
  for (let w = 0; w < WEEKS; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      const key = dayKey(date);
      col.push({ key, count: days.value[key] ?? 0, future: date > today, today: key === todayKey });
    }
    cols.push(col);
  }
  return cols;
});

function level(n: number) {
  if (n === 0) return "l0";
  if (n < 10) return "l1";
  if (n < 30) return "l2";
  return "l3";
}
</script>

<template>
  <div>
    <div class="flex justify-between gap-[3px] overflow-x-auto pb-1">
      <div v-for="(col, i) in grid" :key="i" class="flex flex-col gap-[3px]">
        <div
          v-for="cell in col"
          :key="cell.key"
          class="cell size-2.5 rounded-[2px] sm:size-3.5 sm:rounded-[2px]"
          :class="[cell.future ? 'opacity-0' : level(cell.count), cell.today && '!bg-yellow']"
          :title="`${cell.key}：${cell.count} 题`"
        />
      </div>
    </div>
    <div class="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">
      少<span class="cell l0 size-2.5 rounded-[2px]" /><span class="cell l1 size-2.5 rounded-[2px]" /><span class="cell l2 size-2.5 rounded-[2px]" /><span class="cell l3 size-2.5 rounded-[2px]" />多
    </div>
  </div>
</template>

<style scoped>
.l0 { background: var(--canvas); }
.l1 { background: color-mix(in srgb, var(--green) 35%, var(--canvas)); }
.l2 { background: color-mix(in srgb, var(--green) 70%, var(--canvas)); }
.l3 { background: var(--green); }
</style>
