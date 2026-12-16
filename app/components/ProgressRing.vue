<script setup lang="ts">
const props = withDefaults(defineProps<{ value: number | null; size?: number; stroke?: number }>(), { size: 112, stroke: 6 });
const r = computed(() => (props.size - props.stroke) / 2);
const c = computed(() => 2 * Math.PI * r.value);
const offset = computed(() => c.value * (1 - (props.value ?? 0) / 100));
</script>

<template>
  <div class="relative grid place-items-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" class="-rotate-90">
      <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" stroke="var(--track, var(--subtle))" :stroke-width="stroke" />
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        fill="none"
        stroke="var(--ring, var(--accent))" stroke-linecap="round"
        :stroke-width="stroke"
        :stroke-dasharray="c"
        :stroke-dashoffset="offset"
        class="transition-[stroke-dashoffset] duration-500 ease-out"
      />
    </svg>
    <div class="absolute inset-0 grid place-items-center text-center">
      <slot />
    </div>
  </div>
</template>
