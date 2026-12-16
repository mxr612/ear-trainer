<script setup lang="ts">
import type { Component } from "vue";

defineProps<{
  icon: Component;
  /** Small English label above the title. */
  eyebrow: string;
  title: string;
  description: string;
}>();

const route = useRoute();
const tone = computed(() => moduleOf(route.path)?.tone ?? "tone-blue");
</script>

<template>
  <header class="flex flex-wrap items-center justify-between gap-4" :class="tone">
    <div class="flex items-center gap-4 sm:gap-5">
      <!-- Colour block with a geometric cut -->
      <span class="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-tone text-tone-ink sm:size-16">
        <span class="absolute -right-4 -bottom-4 size-10 rounded-full bg-black/10" aria-hidden="true" />
        <component :is="icon" class="relative size-6 sm:size-7" />
      </span>
      <div>
        <div class="text-xs font-medium tracking-wider text-muted uppercase">{{ eyebrow }}</div>
        <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">{{ title }}</h1>
        <p class="mt-1 max-w-xl text-sm text-muted">{{ description }}</p>
      </div>
    </div>
    <div class="flex items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
