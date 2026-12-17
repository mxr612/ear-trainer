<script setup lang="ts">
const SHAPES = logoBands().map((band, i) => ({ d: bandPath(band), fill: `var(--${LOGO_TONES[i]})` }));
</script>

<template>
  <svg viewBox="0 0 1 1" aria-hidden="true">
    <path v-for="s in SHAPES" :key="s.d" :d="s.d" :fill="s.fill" />
  </svg>
</template>
