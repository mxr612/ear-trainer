import tailwindcss from "@tailwindcss/vite";
import { logoSvg } from "./app/utils/logo";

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
        { name: "description", content: "音程、和弦、旋律听写与视唱练习。" },
        { name: "theme-color", content: "#f7f7f5" },
      ],
      link: [
        {
          rel: "icon",
          type: "image/svg+xml",
          href: "data:image/svg+xml," + encodeURIComponent(
            logoSvg({ blue: "#1a73e8", red: "#d93025", yellow: "#f9ab00", green: "#1e8e3e" }),
          ),
        },
      ],
      script: [{ innerHTML: themeScript, tagPosition: "head" }],
    },
  },
});
