import { PitchDetector } from "pitchy";

export interface PitchReading {
  /** Fractional MIDI note number. */
  midi: number;
  clarity: number;
}

export type MicError = "insecure" | "denied" | "notfound" | "unknown";

const MIN_CLARITY = 0.9;
const MIN_RMS = 0.01;

/** Live microphone pitch detection. Calls `onFrame` on every animation frame while running. */
export function usePitchDetector(onFrame?: (reading: PitchReading | null, now: number) => void) {
  const active = ref(false);
  const error = ref<MicError | null>(null);
  const reading = shallowRef<PitchReading | null>(null);
  const level = ref(0);

  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let raf = 0;

  async function start() {
    if (active.value) return true;
    error.value = null;
    if (!navigator.mediaDevices?.getUserMedia) {
      error.value = "insecure";
      return false;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      const name = (e as DOMException).name;
      error.value = name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "notfound" : "unknown";
      return false;
    }
    ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const detector = PitchDetector.forFloat32Array(analyser.fftSize);
    const sampleRate = ctx.sampleRate;
    active.value = true;

    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      level.value = rms;
      const [freq, clarity] = detector.findPitch(buf, sampleRate);
      const r = clarity >= MIN_CLARITY && rms >= MIN_RMS && freq > 60 && freq < 1600
        ? { midi: freqToMidi(freq), clarity }
        : null;
      reading.value = r;
      onFrame?.(r, performance.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return true;
  }

  function stop() {
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    ctx?.close();
    stream = null;
    ctx = null;
    active.value = false;
    reading.value = null;
    level.value = 0;
  }

  onBeforeUnmount(stop);

  return { active, error, reading, level, start, stop };
}

export const MIC_ERROR_TEXT: Record<MicError, string> = {
  insecure: "当前页面无法使用麦克风：请通过 HTTPS 或 localhost 访问。",
  denied: "麦克风权限被拒绝，请在浏览器地址栏中允许使用麦克风后重试。",
  notfound: "没有找到可用的麦克风设备。",
  unknown: "无法打开麦克风，请检查设备后重试。",
};
