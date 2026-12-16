export type MidiStatus = "off" | "requesting" | "on" | "denied" | "unsupported";

export interface MidiDevice {
  id: string;
  name: string;
}

type NoteListener = (midi: number, velocity: number) => void;

// Module-level singletons: one MIDI connection shared by the whole app.
const status = ref<MidiStatus>("off");
const devices = shallowRef<MidiDevice[]>([]);
/** Notes currently held on the MIDI keyboard. */
const held = reactive(new Set<number>());
const lastNote = ref<number | null>(null);
const listeners = new Set<NoteListener>();
let access: MIDIAccess | null = null;
let initialised = false;

/**
 * Web MIDI keyboard input. Note-ons are played through the web piano
 * (when "thru" is on) and forwarded to any page that registered `onNote`.
 */
export function useMidi() {
  const settings = useLocalState("midi.settings", { enabled: false, thru: true, deviceId: "all" });
  const piano = usePiano();

  function handleMessage(e: MIDIMessageEvent) {
    const data = e.data;
    if (!data || data.length < 3) return;
    const cmd = data[0]! & 0xf0;
    const note = data[1]!;
    const velocity = data[2]!;
    if (cmd === 0x90 && velocity > 0) {
      held.add(note);
      lastNote.value = note;
      if (settings.value.thru) piano.noteOn(note, velocity);
      listeners.forEach((l) => l(note, velocity));
    } else if (cmd === 0x80 || (cmd === 0x90 && velocity === 0)) {
      held.delete(note);
      piano.noteOff(note);
    }
  }

  function attach() {
    if (!access) return;
    const list: MidiDevice[] = [];
    access.inputs.forEach((input) => {
      list.push({ id: input.id, name: input.name || "未命名设备" });
      const wanted = settings.value.deviceId === "all" || settings.value.deviceId === input.id;
      input.onmidimessage = wanted && status.value === "on" ? handleMessage : null;
    });
    devices.value = list;
  }

  async function enable() {
    if (!navigator.requestMIDIAccess) {
      status.value = "unsupported";
      return;
    }
    status.value = "requesting";
    try {
      access = await navigator.requestMIDIAccess();
    } catch {
      status.value = "denied";
      settings.value.enabled = false;
      return;
    }
    status.value = "on";
    settings.value.enabled = true;
    access.onstatechange = attach;
    attach();
    piano.preload();
  }

  function disable() {
    status.value = "off";
    settings.value.enabled = false;
    attach();
    held.forEach((n) => piano.noteOff(n));
    held.clear();
  }

  function selectDevice(id: string) {
    settings.value.deviceId = id;
    attach();
  }

  /** Register a note-on handler for the lifetime of the calling component. */
  function onNote(cb: NoteListener) {
    listeners.add(cb);
    onBeforeUnmount(() => listeners.delete(cb));
  }

  if (import.meta.client && !initialised) {
    initialised = true;
    if (settings.value.enabled) enable();
    // Browsers keep audio suspended until a user gesture; resume on the first one
    // so MIDI notes are audible even after an automatic reconnect.
    const unlock = () => {
      piano.ensure();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  return { status, devices, held, lastNote, settings, enable, disable, selectDevice, onNote };
}
