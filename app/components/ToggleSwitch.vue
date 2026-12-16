<script setup lang="ts">
defineProps<{ label: string }>();
const model = defineModel<boolean>({ required: true });
</script>

<template>
  <label class="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink select-none">
    <button
      type="button"
      role="switch"
      :aria-checked="model"
      class="relative h-6 w-10 shrink-0 rounded-full transition-colors"
      :class="model ? 'bg-accent' : 'bg-line-strong'"
      @click="model = !model"
    >
      <span class="absolute top-1 left-1 size-4 rounded-full bg-white transition-transform duration-150" :class="model && 'translate-x-4'" />
    </button>
    {{ label }}
  </label>
</template>
