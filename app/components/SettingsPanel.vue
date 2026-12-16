<script setup lang="ts">
import { SlidersHorizontal, ChevronDown } from "@lucide/vue";

defineProps<{
  /** One-line description of the current settings, shown while collapsed. */
  summary: string;
  /** Shown inside the panel, e.g. that changes apply from the next round. */
  note?: string;
}>();

const open = defineModel<boolean>("open", { default: false });
</script>

<template>
  <section class="card overflow-hidden">
    <button
      class="flex w-full items-center gap-3 rounded-[inherit] px-6 py-4 text-left transition-colors hover:bg-subtle"
      :aria-expanded="open"
      @click="open = !open"
    >
      <SlidersHorizontal class="size-4 shrink-0 text-muted" />
      <span class="text-sm font-medium">练习设置</span>
      <span class="min-w-0 flex-1 truncate text-sm text-muted">{{ summary }}</span>
      <ChevronDown class="size-4 shrink-0 text-muted transition-transform duration-200" :class="open && 'rotate-180'" />
    </button>
    <Transition name="expand">
      <div v-if="open" class="space-y-5 px-6 pt-1 pb-6">
        <p v-if="note" class="rounded-xl bg-accent-soft px-4 py-2.5 text-xs text-accent">{{ note }}</p>
        <slot />
      </div>
    </Transition>
  </section>
</template>
