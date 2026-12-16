import tailwindcss from "@tailwindcss/vite";

// Applied before first paint so the page never flashes the wrong theme.
const themeScript = `(function(){try{var m=localStorage.getItem("theme")||"system";if(m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}})()`;

export default defineNuxtConfig({
  compatibilityDate: "2026-12-01",
  ssr: false,
  devtools: { enabled: false },
  css: ["~/assets/css/main.css"],
  vite: {
    plugins: [tailwindcss()],
    // Pre-bundle lazily imported deps so the dev server doesn't reload the page on first use.
    optimizeDeps: { include: ["abcjs", "pitchy"] },
  },
  app: {
    pageTransition: { name: "page", mode: "out-in" },
    head: {
      title: "练耳 · 视唱练耳练习",
      htmlAttrs: { lang: "zh-CN" },
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
        { name: "description", content: "在浏览器里练习音程、和弦、旋律听写与视唱。" },
        { name: "theme-color", content: "#f7f7f5" },
      ],
      link: [
        {
          rel: "icon",
          type: "image/svg+xml",
          href: "data:image/svg+xml," + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#161616"/><path transform="translate(2 2) scale(.83)" fill="#fff" d="M10 4.5v9.6a3.5 3.5 0 1 0 2 3.15V8.2l6-1.6v5.5a3.5 3.5 0 1 0 2 3.15V2.5z"/></svg>',
          ),
        },
      ],
      script: [{ innerHTML: themeScript, tagPosition: "head" }],
    },
  },
});
