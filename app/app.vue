<template>
  <div class="min-h-dvh">
    <header class="border-b border-slate-200 bg-white">
      <nav class="mx-auto flex max-w-3xl items-center gap-6 px-4 py-3">
        <NuxtLink to="/" class="text-lg font-bold">🎵 练耳</NuxtLink>
        <NuxtLink to="/intervals" class="text-slate-600 hover:text-slate-900" active-class="!text-indigo-600 font-medium">音程听辨</NuxtLink>
      </nav>
    </header>
    <main class="mx-auto max-w-3xl px-4 py-8">
      <NuxtPage />
    </main>
  </div>
</template>
