import { SplendidGrandPiano, type Smplr } from "smplr";

type Status = "idle" | "loading" | "ready" | "fallback";

// Module-level singletons: one AudioContext and one piano for the whole app.
let ctx: AudioContext | null = null;
let piano: Smplr | null = null;
let loading: Promise<void> | null = null;
const status = ref<Status>("idle");
/** True while a phrase is sounding; drives the visualisers. */
const playing = ref(false);
let playingTimer: ReturnType<typeof setTimeout> | undefined;
const activeNodes = new Set<OscillatorNode>();

const LOAD_TIMEOUT_MS = 15000;
const VELOCITY = 85;
// A♭2..C6 — the range used by the exercises (plus a little margin).
const NOTE_RANGE = Array.from({ length: 41 }, (_, i) => 44 + i);

/** Simple triangle-wave tone, used when the piano samples fail to load. */
function synthNote(midi: number, time: number, duration: number) {
  const c = ctx!;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.value = midiToFreq(midi);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.3, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.12, time + 0.3);
  gain.gain.setValueAtTime(0.12, time + duration);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.4);
  osc.connect(gain).connect(c.destination);
  osc.start(time);
  osc.stop(time + duration + 0.45);
  activeNodes.add(osc);
  osc.onended = () => activeNodes.delete(osc);
}

/** Sustained synth note for live playing; returns a release function. */
function synthHold(midi: number, velocity: number): () => void {
  const c = ctx!;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const peak = 0.08 + 0.25 * (velocity / 127);
  const t = c.currentTime;
  osc.type = "triangle";
  osc.frequency.value = midiToFreq(midi);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(peak * 0.4, t + 0.4);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  return () => {
    const now = c.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.stop(now + 0.35);
  };
}

/** Notes currently held down via noteOn (e.g. from a MIDI keyboard) -> release function. */
const liveNotes = new Map<number, () => void>();
const heldDown = new Set<number>();

export interface ScheduledNote {
  midi: number;
  /** Seconds after the start of the phrase. */
  offset: number;
  duration: number;
}

export function usePiano() {
  /** Start downloading samples early; safe to call before any user gesture. */
  function preload() {
    if (!ctx) ctx = new AudioContext();
    if (loading) return loading;
    status.value = "loading";
    const p = SplendidGrandPiano(ctx, {
      // Only fetch the range the exercises use, and a single velocity layer.
      notesToLoad: { notes: NOTE_RANGE, velocityRange: [VELOCITY - 5, VELOCITY + 5] },
    });
    // If samples arrive after the timeout, switch from the synth to the piano.
    p.ready.then(() => {
      piano = p;
      status.value = "ready";
    }).catch((err) => {
      console.warn("Piano samples failed to load", err);
      status.value = "fallback";
    });
    loading = Promise.race([
      p.ready,
      new Promise<void>((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS)),
    ]).catch(() => {}).then(() => {
      if (status.value === "loading") {
        console.warn("Piano samples are slow, using synth until they finish");
        status.value = "fallback";
      }
    });
    return loading;
  }

  async function ensure() {
    await preload();
    if (ctx!.state === "suspended") await ctx!.resume();
  }

  function stop() {
    piano?.stop();
    for (const osc of activeNodes) {
      try { osc.stop(); } catch { /* already stopped */ }
    }
    activeNodes.clear();
  }

  /** Play a phrase. By default anything still sounding is cut off first. */
  async function play(notes: ScheduledNote[], { exclusive = true } = {}) {
    await ensure();
    if (exclusive) stop();
    const t0 = ctx!.currentTime + 0.05;
    const end = Math.max(...notes.map((n) => n.offset + n.duration));
    playing.value = true;
    clearTimeout(playingTimer);
    playingTimer = setTimeout(() => (playing.value = false), end * 1000 + 50);
    for (const n of notes) {
      const time = t0 + n.offset;
      if (piano) piano.start({ note: n.midi, time, duration: n.duration, velocity: VELOCITY });
      else synthNote(n.midi, time, n.duration);
    }
  }

  /** Start a sustained note that rings until noteOff (for live playing). */
  async function noteOn(midi: number, velocity = VELOCITY) {
    heldDown.add(midi);
    liveNotes.get(midi)?.();
    liveNotes.delete(midi);
    await ensure();
    // The key may already have been released while the samples were loading.
    if (!heldDown.has(midi)) return;
    if (piano) {
      const handle = piano.start({ note: midi, velocity });
      liveNotes.set(midi, () => handle.stop());
    } else {
      liveNotes.set(midi, synthHold(midi, velocity));
    }
  }

  function noteOff(midi: number) {
    heldDown.delete(midi);
    liveNotes.get(midi)?.();
    liveNotes.delete(midi);
  }

  return { status: readonly(status), playing: readonly(playing), preload, ensure, play, stop, noteOn, noteOff };
}
