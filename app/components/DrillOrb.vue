<script setup lang="ts">
import { Play, Volume2, Check } from "@lucide/vue";

/** The round play target of a choice drill: starts the first question, then replays. */
const props = withDefaults(defineProps<{ drill: DrillView; canStart: boolean; size?: number }>(), { size: 104 });
const phase = computed(() => props.drill.phase.value);
</script>

<template>
  <button
    class="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed"
    :aria-label="phase === 'idle' ? '开始' : '重听'"
    :disabled="phase === 'idle' && !canStart"
    @click="phase === 'idle' ? drill.next() : drill.replay()"
  >
    <SoundOrb
      :playing="drill.playing.value"
      :state="phase === 'solved' && !drill.revealed.value ? 'correct' : 'idle'"
      :shake-key="drill.wrongPicks.value.length"
      :size="size"
    >
      <span class="grid size-9 place-items-center">
        <Play v-if="phase === 'idle'" class="size-8 translate-x-0.5" fill="currentColor" />
        <Check v-else-if="phase === 'solved' && !drill.revealed.value" class="size-9" :stroke-width="3" />
        <Volume2 v-else class="size-8" />
      </span>
    </SoundOrb>
  </button>
</template>
