export type ColorMode = "system" | "light" | "dark";

const mode = ref<ColorMode>("system");
let initialised = false;

function apply() {
  const dark = mode.value === "dark" || (mode.value === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function useColorMode() {
  if (import.meta.client && !initialised) {
    initialised = true;
    mode.value = (localStorage.getItem("theme") as ColorMode) || "system";
    apply();
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
    watch(mode, (m) => {
      localStorage.setItem("theme", m);
      apply();
    });
  }

  function cycle() {
    mode.value = mode.value === "system" ? "light" : mode.value === "light" ? "dark" : "system";
  }

  return { mode, cycle };
}
