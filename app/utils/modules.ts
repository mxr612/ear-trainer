import { ArrowUpDown, Layers, PenLine, Mic } from "@lucide/vue";

export const MODULES = [
  {
    to: "/intervals",
    short: "音程",
    title: "音程听辨",
    desc: "听两个音，判断它们之间的距离。支持上行、下行与和声音程。",
    icon: ArrowUpDown,
    statsKey: "intervals",
    tone: "tone-blue",
  },
  {
    to: "/chords",
    short: "和弦",
    title: "和弦听辨",
    desc: "辨认三和弦与七和弦的性质，可加入转位和分解演奏。",
    icon: Layers,
    statsKey: "chords",
    tone: "tone-red",
  },
  {
    to: "/dictation",
    short: "听写",
    title: "旋律听写",
    desc: "听一段短旋律，在键盘上把它弹出来，再与五线谱逐音对照。",
    icon: PenLine,
    statsKey: "dictation",
    tone: "tone-yellow",
  },
  {
    to: "/sight-singing",
    short: "视唱",
    title: "视唱",
    desc: "看谱演唱，实时检测音高，唱准每一个音。",
    icon: Mic,
    statsKey: "sing",
    tone: "tone-green",
  },
] as const;

/** The module whose page is at `path`, if any. */
export function moduleOf(path: string) {
  return MODULES.find((m) => path.startsWith(m.to));
}
