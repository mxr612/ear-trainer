<script setup lang="ts">
import { KeyboardMusic, Plug, Unplug } from "@lucide/vue";

const midi = useMidi();
const { status, devices, held, lastNote, settings } = midi;
const open = ref(false);
const root = ref<HTMLElement>();

function onDocClick(e: MouseEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false;
}
onMounted(() => document.addEventListener("pointerdown", onDocClick));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onDocClick));

const statusText = computed(() => {
  switch (status.value) {
    case "on":
      return devices.value.length ? `已连接 ${devices.value.length} 个设备` : "已启用，等待设备接入…";
    case "requesting":
      return "正在请求权限…";
    case "denied":
      return "权限被拒绝，请在浏览器地址栏的站点设置中允许 MIDI 后重试。";
    case "unsupported":
      return "当前浏览器不支持 Web MIDI。请使用 Chrome、Edge 或 Firefox（Safari 暂不支持）。";
    default:
      return "未启用";
  }
});

const connected = computed(() => status.value === "on" && devices.value.length > 0);
const thru = computed({
  get: () => settings.value.thru,
  set: (v) => (settings.value.thru = v),
});

// Flash the button when a note arrives.
const flash = ref(false);
watch(lastNote, () => {
  flash.value = false;
  requestAnimationFrame(() => (flash.value = true));
});
</script>

<template>
  <div ref="root" class="relative">
    <button
      class="relative grid size-10 place-items-center rounded-full transition-colors hover:bg-surface"
      :class="connected ? 'text-accent' : 'text-muted hover:text-ink'"
      :title="`MIDI 键盘：${statusText}`"
      aria-label="MIDI 键盘设置"
      :aria-expanded="open"
      @click="open = !open"
    >
      <KeyboardMusic class="size-5" />
      <span
        v-if="status === 'on'"
        class="absolute top-2 right-2 size-2 rounded-full ring-2 ring-canvas"
        :class="[connected ? 'bg-good' : 'bg-warn', flash && 'midi-flash']"
        @animationend="flash = false"
      />
    </button>

    <Transition name="expand">
      <div
        v-if="open"
        class="absolute top-full right-0 z-50 mt-2 w-80 rounded-3xl bg-subtle p-5"
      >
        <div class="flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-xl bg-blue text-[var(--on-blue)]">
            <KeyboardMusic class="size-5" />
          </span>
          <div class="min-w-0">
            <div class="font-medium">MIDI 键盘</div>
            <div class="text-xs text-muted">{{ statusText }}</div>
          </div>
        </div>

        <template v-if="status === 'on'">
          <div v-if="devices.length" class="mt-5">
            <div class="label mb-2">输入设备</div>
            <div class="flex flex-wrap gap-2">
              <button class="chip" :aria-pressed="settings.deviceId === 'all'" @click="midi.selectDevice('all')">全部</button>
              <button
                v-for="d in devices"
                :key="d.id"
                class="chip max-w-full truncate"
                :aria-pressed="settings.deviceId === d.id"
                @click="midi.selectDevice(d.id)"
              >
                {{ d.name }}
              </button>
            </div>
          </div>

          <div class="mt-5">
            <ToggleSwitch v-model="thru" label="用网页钢琴发声" />
            <p class="mt-1.5 pl-12.5 text-xs text-muted">键盘自带音源时可以关闭。</p>
          </div>

          <div class="mt-5 flex items-center justify-between rounded-2xl bg-canvas px-4 py-3">
            <span class="text-xs text-muted">最近弹奏</span>
            <span class="num text-lg font-semibold" :class="held.size ? 'text-accent' : ''">
              {{ lastNote === null ? "—" : midiToName(lastNote) }}
            </span>
          </div>
          <p class="mt-3 text-xs text-muted">在「旋律听写」中可以直接用键盘弹出答案。</p>

          <button class="btn btn-ghost mt-4 w-full" @click="midi.disable()"><Unplug class="size-4" />停用 MIDI</button>
        </template>

        <button
          v-else-if="status !== 'unsupported'"
          class="btn btn-primary mt-5 w-full"
          :disabled="status === 'requesting'"
          @click="midi.enable()"
        >
          <Plug class="size-4" />{{ status === "denied" ? "重试" : "启用 MIDI 键盘" }}
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.midi-flash { animation: flash 0.35s ease-out; }
@keyframes flash {
  0% { transform: scale(1.9); }
  100% { transform: scale(1); }
}
</style>
