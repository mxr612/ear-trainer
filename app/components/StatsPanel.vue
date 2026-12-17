<script setup lang="ts">
import type { Component } from "vue";
import { RotateCcw, ArrowUpRight } from "@lucide/vue";

/**
 * All-time record for an exercise: a few headline figures, then per-category accuracy
 * for the categories that have data, weakest first.
 */
const props = defineProps<{
  title: string;
  icon: Component;
  /** Module tone class, e.g. "tone-blue". */
  tone: string;
  /** Link to the exercise. */
  to: string;
  figures: { label: string; value: string | number }[];
  rows?: { label: string; value: number | null; count: number }[];
  rowsTitle?: string;
}>();
const emit = defineEmits<{ reset: [] }>();

const shown = computed(() =>
  (props.rows ?? []).filter((r) => r.count > 0 && r.value !== null).sort((a, b) => a.value! - b.value! || b.count - a.count),
);

function confirmReset() {
  if (confirm(`清空「${props.title}」的所有记录？`)) emit("reset");
}
</script>

<template>
  <section class="card p-5 sm:p-6" :class="tone">
    <div class="flex items-center justify-between gap-3">
      <NuxtLink :to="to" class="group flex items-center gap-3">
        <span class="grid size-9 place-items-center rounded-xl bg-tone text-tone-ink"><component :is="icon" class="size-4.5" /></span>
        <h2 class="text-base font-semibold">{{ title }}</h2>
        <ArrowUpRight class="size-4 text-muted transition-colors group-hover:text-ink" />
      </NuxtLink>
      <button class="btn btn-ghost -my-2 -mr-2 h-8 px-3 text-xs" @click="confirmReset"><RotateCcw class="size-3.5" />清空</button>
    </div>
    <div class="mt-4 grid grid-cols-3 gap-3">
      <div v-for="f in figures" :key="f.label" class="rounded-2xl bg-canvas px-4 py-3">
        <div class="num text-2xl font-semibold">{{ f.value }}</div>
        <div class="text-xs text-muted">{{ f.label }}</div>
      </div>
    </div>
    <template v-if="shown.length">
      <h3 class="label mt-6 mb-3">{{ rowsTitle ?? "分项正确率" }}</h3>
      <div class="grid gap-y-2.5">
        <div v-for="r in shown" :key="r.label" class="grid grid-cols-[5.5rem_1fr_2.75rem_2.5rem] items-center gap-3 text-sm">
          <span class="truncate">{{ r.label }}</span>
          <div class="h-2 overflow-hidden rounded-full bg-canvas">
            <div class="h-full rounded-full" :class="r.value! >= 80 ? 'bg-good' : r.value! >= 50 ? 'bg-yellow' : 'bg-bad'" :style="{ width: `${r.value}%` }" />
          </div>
          <span class="num text-right">{{ r.value }}%</span>
          <span class="num text-right text-xs text-muted">{{ r.count }}次</span>
        </div>
      </div>
    </template>
  </section>
</template>
