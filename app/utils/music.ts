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

/** Letter steps above the root for each chord interval (thirds stacked on letters). */
const CHORD_LETTER_STEP: Record<number, number> = { 0: 0, 3: 2, 4: 2, 6: 4, 7: 4, 8: 4, 9: 6, 10: 6, 11: 6 };

/**
 * Note names of a chord in root position, spelled in thirds (G♯–B–D, not A♭–B–D).
 * A black-key root is tried both ways and the spelling with fewer accidentals wins.
 */
export function spellChord(root: number, intervals: number[]): string[] {
  const pc = mod(root, 12);
  const roots = NATURAL_PC.includes(pc)
    ? [NATURAL_PC.indexOf(pc)]
    : [NATURAL_PC.indexOf(pc - 1), NATURAL_PC.indexOf(mod(pc + 1, 12))];
  const options = roots.map((letter0) =>
    intervals.map((iv) => {
      const letter = (letter0 + (CHORD_LETTER_STEP[iv] ?? 0)) % 7;
      let acc = mod(pc + iv - NATURAL_PC[letter]!, 12);
      if (acc > 6) acc -= 12;
      return { name: LETTERS[letter]! + (acc > 0 ? "♯".repeat(acc) : "♭".repeat(-acc)), acc: Math.abs(acc) };
    }),
  );
  const cost = (o: { acc: number }[]) => o.reduce((a, x) => a + x.acc + (x.acc > 1 ? 10 : 0), 0);
  return options.sort((a, b) => cost(a) - cost(b))[0]!.map((x) => x.name);
}

export const INVERSION_NAMES = ["原位", "第一转位", "第二转位", "第三转位"];

/** Semitone offsets from the bass for the given inversion. */
export function invert(intervals: number[], inversion: number): number[] {
  const out = [...intervals];
  for (let i = 0; i < inversion; i++) out.push(out.shift()! + 12);
  const bass = out[0]!;
  return out.map((n) => n - bass);
}

// ---------- Keys & spelling ----------

export type KeyMode = "major" | "minor";

export interface KeyDef {
  id: string;
  name: string;
  /** Display name, e.g. "C 大调" / "a 小调". */
  label: string;
  mode: KeyMode;
  /** Pitch class of the tonic. */
  tonicPc: number;
  /** Letter index (0 = C … 6 = B) of the tonic. */
  letter: number;
  /** Key name in ABC notation. */
  abc: string;
}

const major = (id: string, name: string, tonicPc: number, letter: number): KeyDef =>
  ({ id, name, label: `${name} 大调`, mode: "major", tonicPc, letter, abc: id });
const minor = (id: string, name: string, tonicPc: number, letter: number): KeyDef =>
  ({ id, name, label: `${name} 小调`, mode: "minor", tonicPc, letter, abc: id });

export const KEYS: KeyDef[] = [
  major("C", "C", 0, 0),
  major("G", "G", 7, 4),
  major("D", "D", 2, 1),
  major("A", "A", 9, 5),
  major("F", "F", 5, 3),
  major("Bb", "B♭", 10, 6),
  major("Eb", "E♭", 3, 2),
  minor("Am", "a", 9, 5),
  minor("Em", "e", 4, 2),
  minor("Bm", "b", 11, 6),
  minor("Dm", "d", 2, 1),
  minor("Gm", "g", 7, 4),
  minor("Cm", "c", 0, 0),
];

/** Settings value meaning "a different key every round". */
export const RANDOM_KEY = "random";

export function keyById(id: string): KeyDef {
  return KEYS.find((k) => k.id === id) ?? KEYS[0]!;
}

/** The key for a new round: the chosen one, or any key when set to random. */
export function resolveKey(id: string): KeyDef {
  return id === RANDOM_KEY ? pick(KEYS) : keyById(id);
}

export function keyOptions() {
  return [{ value: RANDOM_KEY, label: "随机" }, ...KEYS.map((k) => ({ value: k.id, label: k.label }))];
}

export function keyLabel(id: string) {
  return id === RANDOM_KEY ? "随机调" : keyById(id).label;
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
export const SOLFEGE = ["do", "re", "mi", "fa", "sol", "la", "si"];

const stepsOf = (key: KeyDef) => (key.mode === "minor" ? MINOR_STEPS : MAJOR_STEPS);

/** Tonic placed between B♭3 and A4 so melodies sit on the treble staff rather than below it. */
export function tonicMidi(key: KeyDef): number {
  return key.tonicPc <= 9 ? 60 + key.tonicPc : 48 + key.tonicPc;
}

/** Intervals of the tonic triad above the tonic. */
export function tonicTriad(key: KeyDef): number[] {
  return [0, key.mode === "minor" ? 3 : 4, 7];
}

/** Scale degree (0-6) of a pitch in the key's natural scale, or -1 if chromatic. */
export function scaleDegree(midi: number, key: KeyDef): number {
  return stepsOf(key).indexOf(mod(midi - key.tonicPc, 12));
}

/**
 * Movable-do syllable. Minor keys are sung la-based (la si do …), with the
 * raised sixth and seventh of melodic/harmonic minor as ♯fa and ♯sol.
 */
export function solfegeOf(midi: number, key: KeyDef): string {
  const d = scaleDegree(midi, key);
  if (key.mode === "major") return SOLFEGE[d] ?? "*";
  if (d >= 0) return SOLFEGE[(d + 5) % 7]!;
  const pc = mod(midi - key.tonicPc, 12);
  return pc === 11 ? "♯sol" : pc === 9 ? "♯fa" : "*";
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
  /** Length of each note (notes first, then placeholders) in beats; quarter notes when omitted. */
  durations?: number[];
  /** Beats per bar (time signature x/4). */
  barBeats?: number;
  /** Number of trailing placeholder notes to show (for unanswered slots). */
  placeholders?: number;
}

const ABC_LENGTH: Record<number, string> = { 0.5: "/", 1: "", 1.5: "3/2", 2: "2", 3: "3", 4: "4" };

export function melodyToAbc(notes: number[], key: KeyDef, opts: AbcOptions = {}): string {
  const barBeats = opts.barBeats ?? 4;
  // Placeholders are real notes (middle line) that the staff renders faded as "ghost" slots.
  const pitches = [...notes.map((n) => midiToAbc(n, key)), ...Array<string>(opts.placeholders ?? 0).fill("B")];
  let body = "";
  let pos = 0;
  pitches.forEach((p, i) => {
    const d = opts.durations?.[i] ?? 1;
    body += p + (ABC_LENGTH[d] ?? "");
    pos += d;
    const next = opts.durations?.[i + 1] ?? 1;
    if (i === pitches.length - 1) return;
    if (pos % barBeats === 0) body += " | ";
    // Two eighths within one beat are beamed (no space between them in ABC).
    else if (!(d === 0.5 && next === 0.5 && pos % 1 === 0.5)) body += " ";
  });
  let abc = `X:1\n%%stretchlast 1\nM:${barBeats}/4\nL:1/4\nK:${key.abc}\n${body} |]`;
  if (opts.solfege && pitches.length) {
    // Placeholders get a dot so the lyric line (and the staff height) is the same before and after.
    const syl = [...notes.map((n) => solfegeOf(n, key)), ...Array(opts.placeholders ?? 0).fill("·")];
    abc += `\nw: ${syl.join(" ")}`;
  }
  return abc;
}

// ---------- Melody generation ----------

export type RangeId = "narrow" | "mid" | "wide";

/** Melodic range around the tonic (semitones) and the largest leap (scale steps). */
export const RANGES: { id: RangeId; label: string; low: number; high: number; leap: number }[] = [
  { id: "narrow", label: "窄", low: -3, high: 7, leap: 3 },
  { id: "mid", label: "中", low: -5, high: 9, leap: 4 },
  { id: "wide", label: "宽", low: -8, high: 14, leap: 5 },
];

export function rangeOf(key: KeyDef, id: RangeId) {
  const r = RANGES.find((x) => x.id === id) ?? RANGES[1]!;
  const t = tonicMidi(key);
  return { low: t + r.low, high: t + r.high, leap: r.leap };
}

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

/**
 * Random tonal melody following common voice-leading rules:
 * starts on a tonic-triad note, moves mostly by step, follows a leap with a step
 * the other way, never leaps a tritone, and closes on the tonic approached by step
 * (re–do or si–do; in minor the leading tone is raised, with the sixth raised too
 * when it leads up to it, so there's no augmented second).
 */
export function generateMelody(key: KeyDef, opts: MelodyOptions): number[] {
  // The raised notes of minor are only known once the line is drawn, so redraw the rare line they make awkward.
  let melody = draftMelody(key, opts);
  for (let i = 0; i < 50 && !singable(melody, key); i++) melody = draftMelody(key, opts);
  return melody;
}

/** No tritone leaps and no augmented second (natural sixth ↔ raised seventh of minor). */
function singable(melody: number[], key: KeyDef): boolean {
  return melody.every((m, i) => {
    if (!i) return true;
    const prev = melody[i - 1]!;
    if (Math.abs(m - prev) === 6) return false;
    const pcs = [mod(prev - key.tonicPc, 12), mod(m - key.tonicPc, 12)].sort((x, y) => x - y);
    return !(key.mode === "minor" && Math.abs(m - prev) === 3 && pcs[0] === 8 && pcs[1] === 11);
  });
}

function draftMelody(key: KeyDef, opts: MelodyOptions): number[] {
  const tonic = tonicMidi(key);
  const steps = stepsOf(key);
  const maxLeap = opts.maxLeap ?? 4;
  const base = (d: number) => tonic + 12 * Math.floor(d / 7) + steps[mod(d, 7)]!;
  const inRange = (d: number) => base(d) >= opts.low && base(d) <= opts.high;
  const leapWeight = [opts.repeatWeight ?? 0.5, 5, 2.4, 1.3, 0.8, 0.5];
  const n = Math.max(3, opts.length);

  const starts = [0, 2, 4, -3].filter(inRange);
  const degrees = [weightedPick(starts, starts.map((d) => (d === 0 ? 4 : 2)))];

  const choose = (prev: number, last: number, filter: (d: number) => boolean = () => true) => {
    const options: number[] = [];
    const ws: number[] = [];
    for (let m = -maxLeap; m <= maxLeap; m++) {
      const d = prev + m;
      if (!inRange(d) || !filter(d) || Math.abs(base(d) - base(prev)) === 6) continue;
      let w = leapWeight[Math.abs(m)] ?? 0.3;
      // Recover from a leap: step back the other way.
      if (Math.abs(last) >= 2 && m !== 0) w *= Math.sign(m) !== Math.sign(last) ? (Math.abs(m) === 1 ? 4 : 1) : 0.15;
      if (w > 0) {
        options.push(d);
        ws.push(w);
      }
    }
    return options.length ? weightedPick(options, ws) : null;
  };

  while (degrees.length < n - 2) {
    const prev = degrees.at(-1)!;
    const last = degrees.length > 1 ? prev - degrees.at(-2)! : 0;
    degrees.push(choose(prev, last) ?? prev);
  }
  // Cadence: a note a step from a tonic, then that tonic.
  const prev = degrees.at(-1)!;
  const last = degrees.length > 1 ? prev - degrees.at(-2)! : 0;
  const tonics = [-7, 0, 7].filter(inRange);
  const nearTonic = (d: number) => tonics.some((t) => Math.abs(d - t) === 1);
  const penult = choose(prev, last, (d) => nearTonic(d) && d !== prev) ?? choose(prev, last, nearTonic) ?? 1;
  degrees.push(penult);
  degrees.push(tonics.sort((a, b) => Math.abs(a - penult) - Math.abs(b - penult))[0] ?? 0);

  return degrees.map((d, i) => {
    let midi = base(d);
    if (key.mode === "minor") {
      const next = degrees[i + 1];
      // Seventh leading up to the tonic → raised.
      if (mod(d, 7) === 6 && next === d + 1) midi += 1;
      // Sixth leading up to a raised seventh → raised as well.
      if (mod(d, 7) === 5 && next === d + 1 && degrees[i + 2] === d + 2) midi += 1;
    }
    return midi;
  });
}

export type RhythmMode = "even" | "varied";

/**
 * Note lengths in beats for a melody of n notes in barBeats/4 time.
 * Even: all quarters. Varied: quarters, eighth pairs, halves and dotted
 * quarter + eighth, kept inside the bar; halves and dotted figures start on strong beats.
 * The last note always lasts until the end of its bar.
 */
export function generateRhythm(n: number, barBeats: number, mode: RhythmMode): number[] {
  const out: number[] = [];
  let pos = 0;
  while (out.length < n - 1) {
    const left = n - 1 - out.length;
    const inBar = pos % barBeats;
    const room = barBeats - inBar;
    const strong = inBar % 2 === 0;
    const cells = (mode === "even"
      ? [{ d: [1], w: 1 }]
      : [
          { d: [1], w: 4 },
          { d: [0.5, 0.5], w: 2 },
          { d: [2], w: strong ? 1.5 : 0 },
          { d: [1.5, 0.5], w: strong ? 1 : 0 },
        ]
    ).filter((c) => c.w > 0 && c.d.length <= left && c.d.reduce((a, b) => a + b, 0) <= room);
    const c = weightedPick(cells, cells.map((x) => x.w));
    out.push(...c.d);
    pos += c.d.reduce((a, b) => a + b, 0);
  }
  out.push(barBeats - (pos % barBeats));
  return out;
}

/** Onset of each note in beats, plus the total length. */
export function onsets(durations: number[]): { starts: number[]; total: number } {
  const starts: number[] = [];
  let t = 0;
  for (const d of durations) {
    starts.push(t);
    t += d;
  }
  return { starts, total: t };
}

// ---------- Piano roll ----------

/** A note on the dictation piano roll. */
export interface RollNote {
  midi: number;
  /** Start and end in eighth-note columns. */
  start: number;
  end: number;
}

/** A melody as roll notes. */
export function melodyToRoll(melody: number[], durations: number[]): RollNote[] {
  const { starts } = onsets(durations);
  return melody.map((midi, i) => ({ midi, start: starts[i]! * 2, end: (starts[i]! + durations[i]!) * 2 }));
}

/**
 * A staff with only key, time signature and empty bars. An empty lyric line keeps the
 * staff as tall as the answer that later replaces it (with solfège under the notes).
 */
export function emptyBarsAbc(key: KeyDef, barBeats: number, bars: number): string {
  const body = Array.from({ length: bars }, () => `x${barBeats}`).join(" | ");
  return `X:1\n%%stretchlast 1\nM:${barBeats}/4\nL:1/4\nK:${key.abc}\n${body} |]\nw:`;
}

// ---------- UI marks ----------

/** Highlight applied to a note on the staff. */
export type NoteMark = "current" | "good" | "bad" | "dim" | "ghost" | "next";
