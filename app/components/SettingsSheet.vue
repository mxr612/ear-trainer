<script setup lang="ts">
import { SlidersHorizontal, X } from "@lucide/vue";

/** Settings live in a modal sheet, outside the practice flow. Renders its own trigger button. */
const open = defineModel<boolean>("open", { default: false });

watch(open, (v) => (modalOpen.value = v));
function onKey(e: KeyboardEvent) {
  if (open.value && e.key === "Escape") open.value = false;
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  modalOpen.value = false;
});
</script>

<template>
  <button class="btn btn-secondary" aria-haspopup="dialog" @click="open = true">
    <SlidersHorizontal class="size-4" />设置
  </button>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="open = false">
        <div role="dialog" aria-modal="true" aria-labelledby="settings-title" class="sheet-panel max-h-[88dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-canvas p-6 sm:max-w-xl sm:rounded-[1.75rem]">
          <div class="mb-6 flex items-center justify-between">
            <h2 id="settings-title" class="text-lg font-semibold">练习设置</h2>
            <button class="-mr-2 grid size-10 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink" aria-label="关闭" @click="open = false">
              <X class="size-5" />
            </button>
          </div>
          <div class="space-y-6"><slot /></div>
          <div class="mt-8 flex justify-end">
            <button class="btn btn-primary" @click="open = false">完成</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
