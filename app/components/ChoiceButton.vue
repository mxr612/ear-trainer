<script setup lang="ts">
import { Check, X } from "@lucide/vue";

defineProps<{
  label: string;
  sub?: string;
  hotkey?: string;
  /** correct: picked right; answer: shown via "看答案"; wrong: picked wrong. */
  state: ChoiceState;
  disabled?: boolean;
}>();
</script>

<template>
  <button
    type="button"
    class="choice flex min-h-14 items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left transition-colors select-none disabled:cursor-not-allowed"
    :class="[`choice-${state}`, state === 'wrong' && 'animate-shake']"
    :disabled="disabled || state === 'wrong'"
  >
    <span class="min-w-0">
      <span class="block font-medium" :class="state === 'wrong' && 'line-through'">{{ label }}</span>
      <span v-if="sub" class="num block text-xs opacity-60">{{ sub }}</span>
    </span>
    <Check v-if="state === 'correct' || state === 'answer'" class="size-5 shrink-0" :stroke-width="2.5" />
    <X v-else-if="state === 'wrong'" class="size-5 shrink-0" />
    <span v-else-if="hotkey" class="kbd hidden text-muted sm:inline-flex">{{ hotkey }}</span>
  </button>
</template>

<style scoped>
.choice-idle { background: var(--canvas); }
.choice-idle:not(:disabled):hover { background: var(--subtle); }
.choice-idle:disabled { opacity: 0.5; }
.choice-correct { background: var(--good); color: var(--good-ink); }
.choice-answer { background: var(--good-soft); color: var(--good); }
.choice-wrong { background: var(--bad-soft); color: var(--bad); }
</style>
