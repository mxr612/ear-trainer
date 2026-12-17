<script setup lang="ts">
import { SlidersHorizontal } from "@lucide/vue";

/**
 * The single working surface of every exercise, read top to bottom:
 * context line → body (prompt and answer input) → action bar → optional footer (e.g. keyboard).
 * The action bar keeps listening/secondary actions on the left and exactly one primary action on the right.
 */
defineProps<{
  /** Current settings in short form; clicking it opens the settings. */
  context: string;
  /** This visit's progress, e.g. "本次 3/4 · 连对 2". */
  session?: string;
  /** A question is waiting for an answer. */
  live?: boolean;
}>();
const emit = defineEmits<{ settings: [] }>();
</script>

<template>
  <section class="card" :class="live && 'is-live'">
    <!-- Sits in the top padding so it never pushes content -->
    <PianoStatus class="pointer-events-none absolute inset-x-0 top-1 text-center" />
    <div class="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
      <button class="pill min-w-0 transition-colors hover:text-ink" title="练习设置" @click="emit('settings')">
        <SlidersHorizontal class="size-3.5 shrink-0" /><span class="truncate">{{ context }}</span>
      </button>
      <span v-if="session" class="num shrink-0 text-xs text-muted">{{ session }}</span>
    </div>
    <div class="p-5 sm:p-6"><slot /></div>
    <div class="flex items-center justify-between gap-2 px-5 pb-5 sm:px-6 sm:pb-6">
      <div class="flex min-w-0 items-center gap-1"><slot name="secondary" /></div>
      <div class="flex shrink-0 items-center gap-2"><slot name="primary" /></div>
    </div>
    <slot name="footer" />
  </section>
</template>
