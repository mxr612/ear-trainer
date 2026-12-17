<script setup lang="ts">
/**
 * The single working surface of every exercise, read top to bottom:
 * context line → body (prompt and answer input) → action bar → optional footer (e.g. keyboard).
 * The action bar keeps listening/secondary actions on the left and exactly one primary action on the right.
 */
defineProps<{
  /** Current settings in short form. */
  context: string;
  /** This visit's progress, e.g. "本次 3/4 · 连对 2". */
  session?: string;
  /** A question is waiting for an answer. */
  live?: boolean;
}>();
</script>

<template>
  <section class="card" :class="live && 'is-live'">
    <!-- Sits in the top padding so it never pushes content -->
    <PianoStatus class="pointer-events-none absolute inset-x-0 top-1 text-center" />
    <div class="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
      <span class="min-w-0 truncate text-xs text-muted">{{ context }}</span>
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
