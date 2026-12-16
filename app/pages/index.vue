<script setup lang="ts">
import { ArrowRight } from "@lucide/vue";

const DAILY_GOAL = 30;
const { today, dayStreak, total, days, dayKey } = useActivity();

/** Practice counts for the last 7 days, oldest first. */
const week = computed(() => {
  const out: { label: string; count: number; today: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({ label: "日一二三四五六"[d.getDay()]!, count: days.value[dayKey(d)] ?? 0, today: i === 0 });
  }
  return out;
});
const weekMax = computed(() => Math.max(10, ...week.value.map((w) => w.count)));

const moduleStats = MODULES.map((m) => {
  const { state, accuracy } = useStats(m.statsKey);
  return { ...m, state, accuracy };
});

const goal = computed(() => Math.min(100, Math.round((today.value / DAILY_GOAL) * 100)));

const greeting = computed(() => {
  const h = new Date().getHours();
  if (h < 6) return "夜深了，轻声练";
  if (h < 11) return "早上好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
});
</script>

<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
    <!-- Hero: blue block with a geometric composition -->
    <section class="tone-blue relative min-h-[22rem] overflow-hidden rounded-[2rem] bg-tone p-7 text-tone-ink sm:col-span-2 sm:row-span-2 sm:p-10">
      <div class="pointer-events-none absolute right-0 bottom-0 size-56 sm:size-72" aria-hidden="true">
        <span class="absolute right-[-18%] bottom-[-18%] size-[70%] rounded-full bg-yellow" />
        <span class="absolute right-[38%] bottom-0 size-[34%] rounded-tl-full bg-red" />
        <span class="absolute right-0 bottom-[52%] h-[30%] w-[18%] rounded-l-2xl bg-green" />
      </div>
      <div class="relative max-w-md">
        <p class="text-sm font-medium opacity-80">{{ greeting }}</p>
        <h1 class="mt-4 text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">每天十分钟<br />练出一对好耳朵</h1>
        <p class="mt-4 max-w-sm opacity-80">音程、和弦、旋律听写与视唱。无需注册，记录只保存在你自己的浏览器里。</p>
        <div class="mt-8 flex flex-wrap items-center gap-3">
          <NuxtLink to="/intervals" class="btn btn-lg bg-tone-ink text-tone hover:opacity-90">开始练习 <ArrowRight class="size-4" /></NuxtLink>
          <NuxtLink to="/sight-singing" class="btn btn-lg bg-black/10 text-tone-ink hover:bg-black/20">试试视唱</NuxtLink>
        </div>
      </div>
    </section>

    <!-- Daily goal -->
    <section class="card flex items-center gap-5 p-6" style="--track: var(--canvas)">
      <ProgressRing :value="goal" :size="76" :stroke="8">
        <span class="num text-sm font-semibold">{{ goal }}%</span>
      </ProgressRing>
      <div>
        <div class="label">今日目标</div>
        <div class="mt-1"><span class="num text-4xl font-semibold">{{ today }}</span><span class="text-sm text-muted"> / {{ DAILY_GOAL }}</span></div>
      </div>
    </section>

    <!-- Streak: yellow block -->
    <section class="tone-yellow relative overflow-hidden rounded-[1.75rem] bg-tone p-6 text-tone-ink">
      <span class="pointer-events-none absolute -top-6 -right-6 size-24 rounded-full bg-black/8" aria-hidden="true" />
      <div class="relative text-xs font-medium opacity-75">连续练习</div>
      <div class="relative mt-1"><span class="num text-5xl font-semibold">{{ dayStreak }}</span><span class="text-sm"> 天</span></div>
      <div class="relative mt-1 text-xs opacity-75">累计 <span class="num font-semibold">{{ total }}</span> 题</div>
    </section>

    <!-- Modules: one solid colour each -->
    <div class="grid gap-3 sm:col-span-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
    <NuxtLink
      v-for="m in moduleStats"
      :key="m.to"
      :to="m.to"
      class="module group relative flex min-h-52 flex-col overflow-hidden rounded-[1.75rem] bg-tone p-6 text-tone-ink sm:min-h-60"
      :class="m.tone"
    >
      <div class="relative flex items-start justify-between">
        <span class="grid size-11 place-items-center rounded-full bg-black/10"><component :is="m.icon" class="size-5" /></span>
        <!-- Geometric motif per module -->
        <div class="motif relative h-14 w-20" aria-hidden="true">
          <template v-if="m.statsKey === 'intervals'">
            <span class="absolute bottom-0 left-0 size-7 rounded-full bg-white/30" />
            <span class="absolute top-0 right-0 size-7 rounded-full bg-white/30" />
          </template>
          <template v-else-if="m.statsKey === 'chords'">
            <span v-for="i in 3" :key="i" class="absolute right-0 size-6 rounded-full bg-white/30" :style="{ top: `${(i - 1) * 16}px`, right: `${(i - 1) * 4}px` }" />
          </template>
          <template v-else-if="m.statsKey === 'dictation'">
            <span v-for="i in 4" :key="i" class="absolute bottom-0 w-3.5 rounded-t bg-black/12" :style="{ right: `${(4 - i) * 20}px`, height: `${20 + i * 20}%` }" />
          </template>
          <template v-else>
            <span class="absolute right-0 bottom-0 h-10 w-20 rounded-t-full bg-white/30" />
          </template>
        </div>
      </div>
      <h3 class="relative mt-5 text-xl font-semibold tracking-tight">{{ m.title }}</h3>
      <p class="relative mt-1 max-w-[15rem] flex-1 text-sm opacity-80">{{ m.desc }}</p>
      <div class="relative mt-4 flex gap-2 text-xs">
        <span class="rounded-full bg-black/10 px-3 py-1">已练 <b class="num">{{ m.state.value.total }}</b></span>
        <span class="rounded-full bg-black/10 px-3 py-1">正确率 <b class="num">{{ m.accuracy.value === null ? "—" : `${m.accuracy.value}%` }}</b></span>
      </div>
    </NuxtLink>
    </div>

    <!-- Activity -->
    <section class="card p-6 sm:col-span-3 sm:p-7">
      <div class="grid gap-8 lg:grid-cols-[12rem_1fr]">
        <div>
          <h2 class="label">最近 7 天</h2>
          <div class="mt-4 flex h-24 items-end gap-1.5">
            <div v-for="(w, i) in week" :key="i" class="flex flex-1 flex-col items-center gap-1.5">
              <div class="flex h-18 w-full items-end">
                <div
                  class="w-full rounded-md transition-all duration-500"
                  :class="w.count ? (w.today ? 'bg-blue' : 'bg-ink') : 'bg-canvas'"
                  :style="{ height: `${Math.max(10, (w.count / weekMax) * 100)}%` }"
                  :title="`${w.count} 题`"
                />
              </div>
              <span class="text-[10px]" :class="w.today ? 'font-semibold text-ink' : 'text-muted'">{{ w.label }}</span>
            </div>
          </div>
        </div>
        <div class="min-w-0">
          <h2 class="label mb-4">过去一年</h2>
          <ActivityHeatmap />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.module { transition: transform 0.2s ease; }
.module:hover { transform: translateY(-2px); }
.module .motif > * { transition: transform 0.3s ease; }
.module:hover .motif > * { transform: translateY(-4px); }
</style>
