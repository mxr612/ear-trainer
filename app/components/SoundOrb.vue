<script setup lang="ts">
/**
 * Flat circular play target used as the focal point of each exercise.
 * Shows expanding rings while playing, turns green on a correct answer
 * and shakes on a wrong one.
 */
const props = withDefaults(
  defineProps<{
    playing?: boolean;
    state?: "idle" | "correct" | "wrong";
    /** Changes on every wrong answer so the shake re-triggers. */
    shakeKey?: number;
    size?: number;
  }>(),
  { playing: false, state: "idle", shakeKey: 0, size: 168 },
);

const shaking = ref(false);
watch(
  () => props.shakeKey,
  () => {
    shaking.value = false;
    requestAnimationFrame(() => (shaking.value = true));
  },
);
</script>

<template>
  <div
    class="orb relative grid place-items-center"
    :class="[`orb-${state}`, { 'orb-playing': playing, 'animate-shake': shaking }]"
    :style="{ width: `${size}px`, height: `${size}px` }"
    @animationend.self="shaking = false"
  >
    <span v-for="i in 2" :key="i" class="orb-ring absolute inset-0 rounded-full" :style="{ animationDelay: `${(i - 1) * 0.6}s` }" />
    <div class="orb-core absolute inset-[12%] rounded-full" />
    <div class="relative z-10 grid place-items-center" style="color: var(--c-ink)">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.orb { --c: var(--tone, var(--accent)); --c-soft: var(--tone-soft, var(--accent-soft)); --c-ink: var(--tone-ink, var(--accent-ink)); }
.orb-correct { --c: var(--good); --c-soft: var(--good-soft); --c-ink: var(--good-ink); }
.orb-wrong { --c: var(--bad); --c-soft: var(--bad-soft); --c-ink: #fff; }

.orb-core {
  background: var(--c);
  transition: background-color 0.2s, transform 0.2s;
}
button:hover .orb-core { transform: scale(1.04); }
.orb-playing .orb-core { transform: scale(0.94); }

.orb-ring { background: var(--c-soft); opacity: 0; }
.orb-playing .orb-ring { animation: ripple 1.2s ease-out infinite; }
.orb-idle:not(.orb-playing) .orb-ring:first-of-type,
.orb-correct .orb-ring:first-of-type { opacity: 1; }

@keyframes ripple {
  0% { transform: scale(0.75); opacity: 1; }
  100% { transform: scale(1.15); opacity: 0; }
}
</style>
