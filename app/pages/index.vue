<script setup lang="ts">
const modules = [
  { to: "/intervals", title: "音程听辨", desc: "听两个音，判断它们之间的音程。支持上行、下行与和声音程。", ready: true },
  { to: "", title: "和弦听辨", desc: "大三、小三、减、增与七和弦。", ready: false },
  { to: "", title: "旋律听写", desc: "听一段短旋律，在键盘上把它点出来。", ready: false },
  { to: "", title: "视唱", desc: "看谱演唱，实时检测音高并打分。", ready: false },
];
</script>

<template>
  <div>
    <h1 class="mb-2 text-2xl font-bold">视唱练耳</h1>
    <p class="mb-8 text-slate-600">每天几分钟，把耳朵练出来。</p>
    <div class="grid gap-4 sm:grid-cols-2">
      <component
        :is="m.ready ? resolveComponent('NuxtLink') : 'div'"
        v-for="m in modules"
        :key="m.title"
        :to="m.to || undefined"
        class="rounded-xl border border-slate-200 bg-white p-5 transition"
        :class="m.ready ? 'hover:border-indigo-400 hover:shadow-sm' : 'opacity-50'"
      >
        <div class="mb-1 flex items-center gap-2 font-semibold">
          {{ m.title }}
          <span v-if="!m.ready" class="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500">即将推出</span>
        </div>
        <p class="text-sm text-slate-600">{{ m.desc }}</p>
      </component>
    </div>
  </div>
</template>
