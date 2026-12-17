<script setup lang="ts">
import { Sun, Moon, Monitor, ChartNoAxesColumn } from "@lucide/vue";

const { mode, cycle } = useColorMode();
const route = useRoute();
const pageTone = computed(() => moduleOf(route.path)?.tone ?? "tone-blue");
const themeIcon = computed(() => ({ system: Monitor, light: Sun, dark: Moon })[mode.value]);
const themeLabel = computed(() => ({ system: "跟随系统", light: "浅色", dark: "深色" })[mode.value]);
</script>

<template>
  <div class="min-h-dvh pb-24 sm:pb-0">
    <header class="sticky top-0 z-40 bg-canvas">
      <div class="mx-auto flex h-16 max-w-5xl items-center gap-1 px-4">
        <NuxtLink to="/" class="mr-5 flex items-center gap-2.5" aria-label="练耳首页">
          <!-- Four-colour block mark -->
          <span class="grid size-7 grid-cols-2 grid-rows-2 overflow-hidden rounded-lg" aria-hidden="true">
            <span class="bg-blue" /><span class="bg-red" /><span class="bg-yellow" /><span class="bg-green" />
          </span>
          <span class="text-lg font-semibold tracking-tight">练耳</span>
        </NuxtLink>
        <nav class="hidden items-center gap-1 sm:flex">
          <NuxtLink
            v-for="m in MODULES"
            :key="m.to"
            :to="m.to"
            class="rounded-full px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
            :class="m.tone"
            active-class="nav-active"
          >
            {{ m.short }}
          </NuxtLink>
        </nav>
        <div class="ml-auto" />
        <NuxtLink
          to="/records"
          class="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink"
          active-class="!bg-surface !text-ink"
          title="记录"
          aria-label="记录"
        >
          <ChartNoAxesColumn class="size-5" />
        </NuxtLink>
        <MidiButton />
        <button
          class="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink"
          :title="`主题：${themeLabel}`"
          :aria-label="`切换主题，当前${themeLabel}`"
          @click="cycle"
        >
          <component :is="themeIcon" class="size-5" />
        </button>
      </div>
    </header>

    <main class="mx-auto max-w-5xl px-4 pt-6 pb-12 sm:pt-10" :class="pageTone">
      <NuxtPage />
    </main>

    <footer class="mx-auto hidden max-w-5xl items-center justify-between px-4 pt-4 pb-10 text-xs text-muted sm:flex">
      <span class="flex gap-0.5" aria-hidden="true">
          <span class="size-1.5 rounded-full bg-blue" /><span class="size-1.5 rounded-full bg-red" /><span class="size-1.5 rounded-full bg-yellow" /><span class="size-1.5 rounded-full bg-green" />
        </span>
      <a href="https://github.com/mxr612/ear-trainer" target="_blank" rel="noopener" class="transition-colors hover:text-ink">GitHub ↗</a>
    </footer>

    <!-- Mobile navigation bar -->
    <nav class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 bg-surface px-2 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
      <NuxtLink
        v-for="m in MODULES"
        :key="m.to"
        :to="m.to"
        class="tab flex flex-col items-center gap-1 text-xs font-medium text-muted"
        :class="m.tone"
        active-class="tab-active"
      >
        <span class="tab-pill grid h-8 w-14 place-items-center rounded-full transition-colors">
          <component :is="m.icon" class="size-5" />
        </span>
        {{ m.short }}
      </NuxtLink>
    </nav>
  </div>
</template>

<style>
.nav-active { background: var(--tone-soft) !important; color: var(--ink) !important; }
.dark .nav-active { color: var(--tone) !important; }
.tab-active { color: var(--ink); }
.tab-active .tab-pill { background: var(--tone); color: var(--tone-ink); }
</style>
