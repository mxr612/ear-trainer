<script setup lang="ts" generic="T extends string | number">
/**
 * Toggle chips. With `multiple`, the model is an array of selected values;
 * otherwise it is a single value.
 */
const props = defineProps<{
  options: { value: T; label: string }[];
  multiple?: boolean;
  /** Minimum number of selected items in multiple mode. */
  min?: number;
}>();

const model = defineModel<T | T[]>({ required: true });

/** The chip the user tried to deselect below the minimum, for a short shake. */
const blocked = ref<T | null>(null);
let blockTimer: ReturnType<typeof setTimeout> | undefined;

function selected(v: T) {
  return Array.isArray(model.value) ? model.value.includes(v) : model.value === v;
}

function toggle(v: T) {
  if (!props.multiple) {
    model.value = v;
    return;
  }
  const list = [...(model.value as T[])];
  const i = list.indexOf(v);
  if (i >= 0) {
    if (list.length <= (props.min ?? 0)) {
      blocked.value = v;
      clearTimeout(blockTimer);
      blockTimer = setTimeout(() => (blocked.value = null), 450);
      return;
    }
    list.splice(i, 1);
  } else {
    list.push(v);
  }
  model.value = list;
}
</script>

<template>
  <button
    v-for="o in options"
    :key="o.value"
    type="button"
    class="chip"
    :class="blocked === o.value && 'animate-shake !bg-bad-soft !text-bad'"
    :title="blocked === o.value ? `至少保留 ${min} 项` : undefined"
    :aria-pressed="selected(o.value)"
    @click="toggle(o.value)"
  >
    {{ o.label }}
  </button>
</template>
