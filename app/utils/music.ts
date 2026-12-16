export interface IntervalDef {
  semitones: number;
  short: string;
  name: string;
}

export const INTERVALS: IntervalDef[] = [
  { semitones: 1, short: "m2", name: "小二度" },
  { semitones: 2, short: "M2", name: "大二度" },
  { semitones: 3, short: "m3", name: "小三度" },
  { semitones: 4, short: "M3", name: "大三度" },
  { semitones: 5, short: "P4", name: "纯四度" },
  { semitones: 6, short: "TT", name: "三全音" },
  { semitones: 7, short: "P5", name: "纯五度" },
  { semitones: 8, short: "m6", name: "小六度" },
  { semitones: 9, short: "M6", name: "大六度" },
  { semitones: 10, short: "m7", name: "小七度" },
  { semitones: 11, short: "M7", name: "大七度" },
  { semitones: 12, short: "P8", name: "纯八度" },
];

export type IntervalMode = "asc" | "desc" | "harmonic";

export const MODE_LABELS: Record<IntervalMode, string> = {
  asc: "上行",
  desc: "下行",
  harmonic: "和声",
};

const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

export function midiToName(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}
