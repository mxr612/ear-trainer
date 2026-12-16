<script setup lang="ts">
defineProps<{ label: string; hint?: string }>();
</script>

<template>
  <div class="grid gap-2 sm:grid-cols-[7rem_1fr] sm:gap-4">
    <div class="pt-1.5 text-sm font-medium text-ink">{{ label }}</div>
    <div>
      <div class="flex flex-wrap items-center gap-2"><slot /></div>
      <p v-if="hint" class="mt-2 text-xs text-muted">{{ hint }}</p>
    </div>
  </div>
</template>
