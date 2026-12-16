import { SplendidGrandPiano, type Smplr } from "smplr";

type Status = "idle" | "loading" | "ready" | "fallback";

// Module-level singletons: one AudioContext and one piano for the whole app.
let ctx: AudioContext | null = null;
let piano: Smplr | null = null;
let loading: Promise<void> | null = null;
const status = ref<Status>("idle");
const activeNodes = new Set<OscillatorNode>();

const LOAD_TIMEOUT_MS = 15000;
const VELOCITY = 85;
// C3..G5 — the range used by the exercises (plus a little margin).
const NOTE_RANGE = Array.from({ length: 36 }, (_, i) => 46 + i);

function midiToFreq(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
}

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

  async function play(notes: ScheduledNote[]) {
    await ensure();
    stop();
    const t0 = ctx!.currentTime + 0.05;
    for (const n of notes) {
      const time = t0 + n.offset;
      if (piano) piano.start({ note: n.midi, time, duration: n.duration, velocity: VELOCITY });
      else synthNote(n.midi, time, n.duration);
    }
  }

  return { status: readonly(status), preload, ensure, play, stop };
}
