<script setup lang="ts">
/**
 * Piano loading notice. It always occupies one fixed-height line so that the
 * message disappearing after the samples load doesn't shift the layout.
 */
const { status } = usePiano();
const text = computed(() =>
  status.value === "loading" ? "正在加载钢琴音色…" : status.value === "fallback" ? "钢琴音色尚未加载完成，暂用合成音色" : "",
);
</script>

<template>
  <p class="h-4 text-xs leading-4 transition-opacity" :class="[status === 'fallback' ? 'text-warn' : 'text-muted', !text && 'opacity-0']" aria-live="polite">
    {{ text }}
  </p>
</template>
