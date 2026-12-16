// ---------- Generic helpers ----------

export function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

/** Pick from `items` with the given relative weights. */
export function weightedPick<T>(items: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r < 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function freqToMidi(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

const SHARP_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

/** Name a pitch without key context (common spellings). */
export function midiToName(midi: number, withOctave = true): string {
  const name = SHARP_NAMES[mod(midi, 12)]!;
  return withOctave ? `${name}${Math.floor(midi / 12) - 1}` : name;
}

// ---------- Intervals ----------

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

export const INTERVAL_PRESETS: { name: string; values: number[] }[] = [
  { name: "入门", values: [3, 4, 5, 7, 12] },
  { name: "二度与七度", values: [1, 2, 10, 11] },
  { name: "三度与六度", values: [3, 4, 8, 9] },
  { name: "四五八度", values: [5, 6, 7, 12] },
  { name: "全部", values: INTERVALS.map((i) => i.semitones) },
];

export type IntervalMode = "asc" | "desc" | "harmonic";

export const INTERVAL_MODES: { id: IntervalMode; name: string }[] = [
  { id: "asc", name: "上行" },
  { id: "desc", name: "下行" },
  { id: "harmonic", name: "和声" },
];

// ---------- Chords ----------

export interface ChordDef {
  id: string;
  name: string;
  short: string;
  intervals: number[];
}

export const CHORDS: ChordDef[] = [
  { id: "maj", name: "大三和弦", short: "M", intervals: [0, 4, 7] },
  { id: "min", name: "小三和弦", short: "m", intervals: [0, 3, 7] },
  { id: "dim", name: "减三和弦", short: "dim", intervals: [0, 3, 6] },
  { id: "aug", name: "增三和弦", short: "aug", intervals: [0, 4, 8] },
  { id: "dom7", name: "属七和弦", short: "7", intervals: [0, 4, 7, 10] },
  { id: "maj7", name: "大七和弦", short: "maj7", intervals: [0, 4, 7, 11] },
  { id: "min7", name: "小七和弦", short: "m7", intervals: [0, 3, 7, 10] },
  { id: "hdim7", name: "半减七和弦", short: "ø7", intervals: [0, 3, 6, 10] },
  { id: "dim7", name: "减七和弦", short: "°7", intervals: [0, 3, 6, 9] },
];

export const CHORD_PRESETS: { name: string; values: string[] }[] = [
  { name: "大小三和弦", values: ["maj", "min"] },
  { name: "三和弦", values: ["maj", "min", "dim", "aug"] },
  { name: "七和弦", values: ["dom7", "maj7", "min7", "hdim7", "dim7"] },
  { name: "全部", values: CHORDS.map((c) => c.id) },
];

export type ChordStyle = "block" | "arpeggio" | "both";

export const CHORD_STYLES: { id: ChordStyle; name: string }[] = [
  { id: "block", name: "柱式" },
  { id: "arpeggio", name: "分解" },
  { id: "both", name: "分解 + 柱式" },
];

export const INVERSION_NAMES = ["原位", "第一转位", "第二转位", "第三转位"];

/** Semitone offsets from the bass for the given inversion. */
export function invert(intervals: number[], inversion: number): number[] {
  const out = [...intervals];
  for (let i = 0; i < inversion; i++) out.push(out.shift()! + 12);
  const bass = out[0]!;
  return out.map((n) => n - bass);
}

// ---------- Keys & spelling ----------

export interface KeyDef {
  id: string;
  name: string;
  /** Pitch class of the tonic. */
  tonicPc: number;
  /** Letter index (0 = C … 6 = B) of the tonic. */
  letter: number;
  /** Key name in ABC notation. */
  abc: string;
}

export const KEYS: KeyDef[] = [
  { id: "C", name: "C", tonicPc: 0, letter: 0, abc: "C" },
  { id: "G", name: "G", tonicPc: 7, letter: 4, abc: "G" },
  { id: "D", name: "D", tonicPc: 2, letter: 1, abc: "D" },
  { id: "A", name: "A", tonicPc: 9, letter: 5, abc: "A" },
  { id: "F", name: "F", tonicPc: 5, letter: 3, abc: "F" },
  { id: "Bb", name: "B♭", tonicPc: 10, letter: 6, abc: "Bb" },
  { id: "Eb", name: "E♭", tonicPc: 3, letter: 2, abc: "Eb" },
];

export function keyById(id: string): KeyDef {
  return KEYS.find((k) => k.id === id) ?? KEYS[0]!;
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
export const SOLFEGE = ["do", "re", "mi", "fa", "sol", "la", "si"];

/** Tonic placed between G3 and F♯4 so melodies sit comfortably on a treble staff. */
export function tonicMidi(key: KeyDef): number {
  return key.tonicPc <= 6 ? 60 + key.tonicPc : 48 + key.tonicPc;
}

/** Scale degree (0-6) of a pitch in a major key, or -1 if chromatic. */
export function scaleDegree(midi: number, key: KeyDef): number {
  return MAJOR_STEPS.indexOf(mod(midi - key.tonicPc, 12));
}

interface Spelling {
  letter: number;
  /** -1 flat, 0 natural, +1 sharp. */
  accidental: number;
  octave: number;
}

function spell(midi: number, key: KeyDef): Spelling {
  const pc = mod(midi, 12);
  const degree = scaleDegree(midi, key);
  let letter: number;
  if (degree >= 0) {
    letter = (key.letter + degree) % 7;
  } else {
    // Chromatic note: prefer the natural letter, else sharp spelling.
    letter = NATURAL_PC.indexOf(pc);
    if (letter < 0) letter = NATURAL_PC.indexOf(pc - 1);
  }
  let accidental = pc - NATURAL_PC[letter]!;
  if (accidental > 6) accidental -= 12;
  if (accidental < -6) accidental += 12;
  const octave = Math.round((midi - accidental - NATURAL_PC[letter]!) / 12) - 1;
  return { letter, accidental, octave };
}

/** Name a pitch spelled correctly for the key, e.g. F♯4 in G major. */
export function noteName(midi: number, key: KeyDef, withOctave = true): string {
  const s = spell(midi, key);
  const acc = s.accidental > 0 ? "♯" : s.accidental < 0 ? "♭" : "";
  return `${LETTERS[s.letter]}${acc}${withOctave ? s.octave : ""}`;
}

/** Convert a pitch to an ABC note token (accidentals implied by the key signature). */
function midiToAbc(midi: number, key: KeyDef): string {
  const s = spell(midi, key);
  const diatonic = scaleDegree(midi, key) >= 0;
  let acc = "";
  if (!diatonic) acc = s.accidental > 0 ? "^" : s.accidental < 0 ? "_" : "=";
  let letter = LETTERS[s.letter]!;
  let suffix = "";
  if (s.octave >= 5) {
    letter = letter.toLowerCase();
    suffix = "'".repeat(s.octave - 5);
  } else {
    suffix = ",".repeat(4 - s.octave);
  }
  return acc + letter + suffix;
}

export interface AbcOptions {
  /** Show solfège syllables under the notes. */
  solfege?: boolean;
  /** Notes per bar line. */
  perBar?: number;
  /** Number of trailing placeholder rests to show (for unanswered slots). */
  placeholders?: number;
}

export function melodyToAbc(notes: number[], key: KeyDef, opts: AbcOptions = {}): string {
  const perBar = opts.perBar ?? 4;
  const tokens: string[] = notes.map((n) => midiToAbc(n, key));
  // Placeholders are real notes (middle line) that the staff renders faded as "ghost" slots.
  for (let i = 0; i < (opts.placeholders ?? 0); i++) tokens.push("B");
  const body: string[] = [];
  tokens.forEach((t, i) => {
    body.push(t);
    if ((i + 1) % perBar === 0 && i < tokens.length - 1) body.push("|");
  });
  let abc = `X:1\n%%stretchlast 1\nL:1/4\nK:${key.abc}\n${body.join(" ")} |]`;
  if (opts.solfege && tokens.length) {
    // Placeholders get a dot so the lyric line (and the staff height) is the same before and after.
    const syl = [...notes.map((n) => SOLFEGE[scaleDegree(n, key)] ?? "*"), ...Array(opts.placeholders ?? 0).fill("·")];
    abc += `\nw: ${syl.join(" ")}`;
  }
  return abc;
}

// ---------- Melody generation ----------

export interface MelodyOptions {
  length: number;
  /** Lowest / highest allowed pitch. */
  low: number;
  high: number;
  /** Largest allowed jump in scale steps (e.g. 4 = a fifth). */
  maxLeap?: number;
  /** Relative chance of repeating the previous note (0 = never). */
  repeatWeight?: number;
}

/** Random diatonic melody that starts and ends on the tonic, moving mostly by step. */
export function generateMelody(key: KeyDef, opts: MelodyOptions): number[] {
  const tonic = tonicMidi(key);
  const maxLeap = opts.maxLeap ?? 4;
  const toMidi = (d: number) => tonic + 12 * Math.floor(d / 7) + MAJOR_STEPS[mod(d, 7)]!;
  const inRange = (d: number) => {
    const m = toMidi(d);
    return m >= opts.low && m <= opts.high;
  };

  const moves = [-4, -3, -2, -1, 0, 1, 2, 3, 4].filter((m) => Math.abs(m) <= maxLeap);
  const weights = moves.map((m) => ({ 0: opts.repeatWeight ?? 0.6, 1: 5, 2: 2.5, 3: 1.2, 4: 0.8 })[Math.abs(m) as 0 | 1 | 2 | 3 | 4]);

  const degrees = [0];
  for (let i = 1; i < opts.length; i++) {
    const prev = degrees[i - 1]!;
    if (i === opts.length - 1) {
      // End on the tonic closest to the previous note.
      const target = [-7, 0, 7].map((t) => t).filter(inRange).sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev))[0] ?? 0;
      degrees.push(target);
      break;
    }
    const options = moves.map((m) => prev + m);
    let ws = options.map((d, j) => (inRange(d) ? weights[j]! : 0));
    // Without repeats, the second-to-last note must not be the tonic we're about to end on.
    if (opts.repeatWeight === 0 && i === opts.length - 2) {
      const avoid = ws.map((w, j) => (mod(options[j]!, 7) === 0 ? 0 : w));
      if (avoid.some((w) => w > 0)) ws = avoid;
    }
    degrees.push(weightedPick(options, ws));
  }
  return degrees.map(toMidi);
}

// ---------- UI marks ----------

/** Highlight applied to a note on the staff. */
export type NoteMark = "current" | "good" | "bad" | "dim" | "ghost" | "next";
/** Highlight applied to a key on the on-screen piano. */
export type KeyMark = "active" | "correct" | "wrong" | "hint";
