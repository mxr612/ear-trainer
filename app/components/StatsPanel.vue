<script setup lang="ts">
import { RotateCcw } from "@lucide/vue";

defineProps<{
  /** Accuracy (0-100) shown in the ring, or null when there's no data. */
  ring: number | null;
  ringLabel: string;
  items: { label: string; value: string | number }[];
  /** Per-category accuracy rows. */
  breakdown?: { label: string; value: number | null }[];
  breakdownTitle?: string;
}>();

const emit = defineEmits<{ reset: [] }>();

function confirmReset() {
  if (confirm("清空这个练习的所有记录？")) emit("reset");
}
</script>

<template>
  <section class="card p-5 sm:p-7">
    <div class="mb-6 flex items-center justify-between">
      <h2 class="label">练习统计</h2>
      <button class="btn btn-ghost -my-2 -mr-2 px-3 py-1.5 text-xs" @click="confirmReset">
        <RotateCcw class="size-3.5" />清空
      </button>
    </div>
    <div class="flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
      <ProgressRing :value="ring">
        <div>
          <div class="num text-2xl font-semibold">{{ ring === null ? "—" : `${ring}%` }}</div>
          <div class="text-[11px] text-muted">{{ ringLabel }}</div>
        </div>
      </ProgressRing>
      <div class="grid w-full flex-1 grid-cols-3 gap-4">
        <div v-for="it in items" :key="it.label" class="rounded-2xl bg-canvas p-4">
          <div class="num text-2xl font-semibold sm:text-3xl">{{ it.value }}</div>
          <div class="mt-1 text-xs text-muted">{{ it.label }}</div>
        </div>
      </div>
    </div>
    <div v-if="breakdown?.length" class="mt-6 rounded-2xl bg-canvas p-5">
      <h3 class="label mb-4">{{ breakdownTitle ?? "分项正确率" }}</h3>
      <div class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div v-for="b in breakdown" :key="b.label" class="flex items-center gap-3 text-sm">
          <span class="w-20 shrink-0 truncate text-muted">{{ b.label }}</span>
          <div class="h-2 flex-1 overflow-hidden rounded-full bg-surface">
            <div
              class="h-full rounded-full transition-all duration-700"
              :class="b.value === null ? '' : b.value >= 80 ? 'bar-good' : b.value >= 50 ? 'bar-mid' : 'bar-low'"
              :style="{ width: `${b.value ?? 0}%` }"
            />
          </div>
          <span class="num w-10 shrink-0 text-right" :class="b.value === null && 'text-muted'">
            {{ b.value === null ? "—" : `${b.value}%` }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bar-good { background: var(--good); }
.bar-mid { background: var(--warn); }
.bar-low { background: var(--bad); }
</style>
