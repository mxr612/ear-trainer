<script setup lang="ts">
/**
 * The primary action. When `countdown` is set it fills up over that many ms to show
 * that it will fire by itself (auto-advance); clicking it fires immediately.
 */
defineProps<{ countdown?: number | null; hotkey?: string }>();
</script>

<template>
  <button class="btn btn-primary overflow-hidden">
    <span v-if="countdown" class="countdown absolute inset-0 origin-left" :style="{ animationDuration: `${countdown}ms` }" aria-hidden="true" />
    <span class="relative inline-flex items-center gap-2"><slot /></span>
    <span v-if="hotkey" class="kbd relative ml-1 hidden sm:inline-flex">{{ hotkey }}</span>
  </button>
</template>

<style scoped>
.countdown {
  background: color-mix(in srgb, var(--accent-ink) 22%, transparent);
  animation: fill linear both;
}
@keyframes fill {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
</style>
