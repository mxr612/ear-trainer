import { ArrowUpDown, Layers, PenLine, Mic } from "@lucide/vue";

export const MODULES = [
  {
    to: "/intervals",
    short: "音程",
    title: "音程听辨",
    icon: ArrowUpDown,
    statsKey: "intervals",
    tone: "tone-blue",
  },
  {
    to: "/chords",
    short: "和弦",
    title: "和弦听辨",
    icon: Layers,
    statsKey: "chords",
    tone: "tone-red",
  },
  {
    to: "/dictation",
    short: "听写",
    title: "旋律听写",
    icon: PenLine,
    statsKey: "dictation",
    tone: "tone-yellow",
  },
  {
    to: "/sight-singing",
    short: "视唱",
    title: "视唱",
    icon: Mic,
    statsKey: "sing",
    tone: "tone-green",
  },
] as const;

/** The module whose page is at `path`, if any. */
export function moduleOf(path: string) {
  return MODULES.find((m) => path.startsWith(m.to));
}
