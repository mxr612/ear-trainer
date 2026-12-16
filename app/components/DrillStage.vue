<script setup lang="ts">
import { Play, RotateCw, ArrowRight, Check } from "@lucide/vue";

/** The central "listen and answer" stage shared by the interval and chord drills. */
defineProps<{
  started: boolean;
  /** Small tag above the orb, e.g. "上行音程". */
  tag?: string;
  /** Answer name once solved. */
  solved?: string | null;
  /** Extra detail shown under the solved answer. */
  detail?: string;
  wrongCount: number;
  playing: boolean;
  canStart: boolean;
  intro: string;
}>();

const emit = defineEmits<{ start: []; replay: []; next: [] }>();
</script>

<template>
  <!-- Every slot is always rendered so starting, answering and moving on never change the stage height. -->
  <section
    class="card flex flex-col items-center justify-center overflow-hidden px-6 py-10 text-center"
    :class="started && !solved && 'is-live'"
  >
    <span class="pill mb-6" :class="!(started && tag) && 'invisible'" :aria-hidden="!(started && tag)">{{ tag || "—" }}</span>

    <button
      class="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      :aria-label="started ? '重听' : '开始练习'"
      :disabled="!started && !canStart"
      @click="started ? emit('replay') : emit('start')"
    >
      <SoundOrb :playing="playing" :state="solved ? 'correct' : 'idle'" :shake-key="wrongCount" :size="128">
        <span class="grid size-10 place-items-center">
          <Transition name="pop" mode="out-in">
            <Check v-if="solved" key="ok" class="size-10" :stroke-width="3" />
            <Play v-else-if="!started" key="play" class="size-9 translate-x-0.5" fill="currentColor" />
            <span v-else key="q" class="text-4xl leading-10 font-semibold">?</span>
          </Transition>
        </span>
      </SoundOrb>
    </button>

    <div class="mt-7 flex min-h-20 flex-col items-center justify-center">
      <Transition name="pop" mode="out-in">
        <p v-if="!started" key="intro" class="max-w-sm text-muted">{{ intro }}</p>
        <div v-else-if="solved" key="ok">
          <div class="text-3xl font-semibold tracking-tight text-good">{{ solved }}</div>
          <div v-if="detail" class="num mt-1.5 text-sm text-muted">{{ detail }}</div>
        </div>
        <div v-else-if="wrongCount" :key="`wrong-${wrongCount}`" class="text-lg font-medium text-bad">不对，再听一次</div>
        <div v-else key="ask" class="text-muted">{{ playing ? "仔细听…" : "选出你听到的答案" }}</div>
      </Transition>
    </div>

    <div class="mt-6 flex gap-3">
      <template v-if="started">
        <button class="btn btn-secondary" @click="emit('replay')"><RotateCw class="size-4" />重听<span class="kbd ml-1 hidden sm:inline-flex">空格</span></button>
        <button class="btn btn-primary" @click="emit('next')">下一题<ArrowRight class="size-4" /><span class="kbd ml-1 hidden sm:inline-flex">↵</span></button>
      </template>
      <button v-else class="btn btn-primary" :disabled="!canStart" @click="emit('start')">
        <Play class="size-4" />开始练习<span class="kbd ml-1 hidden sm:inline-flex">空格</span>
      </button>
    </div>

    <PianoStatus class="mt-5" />
  </section>
</template>
