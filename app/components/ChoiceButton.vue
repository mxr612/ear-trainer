<script setup lang="ts">
import { Check, X } from "@lucide/vue";

defineProps<{
  label: string;
  sub?: string;
  hotkey?: string;
  state: "idle" | "correct" | "wrong";
  disabled?: boolean;
}>();
</script>

<template>
  <button
    type="button"
    class="choice flex min-h-16 items-center justify-between gap-2 rounded-2xl px-5 py-3.5 text-left transition-colors select-none disabled:cursor-not-allowed"
    :class="[
      `choice-${state}`,
      state === 'idle' && !disabled && 'choice-hover',
      state === 'idle' && disabled && 'opacity-45',
      state === 'wrong' && 'animate-shake',
    ]"
    :disabled="disabled || state === 'wrong'"
  >
    <span class="min-w-0">
      <span class="block font-medium" :class="state === 'wrong' && 'line-through'">{{ label }}</span>
      <span v-if="sub" class="num mt-0.5 block text-xs opacity-60">{{ sub }}</span>
    </span>
    <Check v-if="state === 'correct'" class="size-5 shrink-0" :stroke-width="2.5" />
    <X v-else-if="state === 'wrong'" class="size-5 shrink-0" />
    <span v-else-if="hotkey" class="kbd hidden sm:inline-flex">{{ hotkey }}</span>
  </button>
</template>

<style scoped>
.choice-idle { background: var(--surface); }
.choice-hover:hover { background: var(--subtle); }
.choice-correct { background: var(--good); color: var(--good-ink); }
.choice-wrong { background: var(--bad-soft); color: var(--bad); }
</style>
