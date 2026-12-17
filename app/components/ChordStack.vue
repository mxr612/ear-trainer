<script setup lang="ts">
/** The intervals stacked inside a chord, bass upward, each segment as wide as its semitones. */
const props = defineProps<{ chord: ChordDef; inversion: number }>();

const parts = computed(() => {
  const ps = invert(props.chord.intervals, props.inversion);
  return ps.slice(1).map((p, i) => {
    const size = p - ps[i]!;
    return { size, name: INTERVALS.find((x) => x.semitones === size)?.name ?? `${size}` };
  });
});
</script>

<template>
  <div class="flex h-7 w-64 max-w-full gap-1" aria-label="和弦结构">
    <span
      v-for="(p, i) in parts"
      :key="i"
      class="grid place-items-center rounded-full text-xs font-medium"
      :class="i % 2 ? 'bg-tone-soft text-ink' : 'bg-tone text-tone-ink'"
      :style="{ flex: p.size }"
    >{{ p.name }}</span>
  </div>
</template>
