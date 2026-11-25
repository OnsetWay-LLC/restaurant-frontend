/*
 * ==========================================
 * THE CALL CHIME
 * ==========================================
 *
 * Two short tones made in the browser (no file
 * to load). Browsers only let sound play after
 * someone taps the page, so the screen asks
 * once for that tap.
 */
let context: AudioContext | null = null;

export function unlockChime(): boolean {
  try {
    context = context ?? new AudioContext();
    void context.resume();

    return true;
  } catch {
    return false;
  }
}

export function playChime(): void {
  if (!context || context.state !== "running") return;

  const start = context.currentTime;

  [880, 1320].forEach((frequency, index) => {
    const tone = context!.createOscillator();
    const gain = context!.createGain();
    const at = start + index * 0.22;

    tone.type = "sine";
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    tone.connect(gain).connect(context!.destination);
    tone.start(at);
    tone.stop(at + 0.22);
  });
}

export const chimeReady = () => context?.state === "running";

/*
 * ==========================================
 * THE CALL ALARM (bell)
 * ==========================================
 *
 * A loud ringing bell — quick ding-ding-ding
 * strikes, then a short pause — repeating until
 * stopped, to be heard across a busy hall.
 * Each strike is a bell tone (a few
 * inharmonic partials that fade out).
 */
const SIREN_MS = 1600;
const PARTIALS: ReadonlyArray<[ratio: number, level: number]> = [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12]];
let sirenTimer: number | null = null;

function strike(at: number): void {
  if (!context) return;

  const gain = context.createGain();

  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.85, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
  gain.connect(context.destination);

  PARTIALS.forEach(([ratio, level]) => {
    const tone = context!.createOscillator();
    const part = context!.createGain();

    tone.type = "sine";
    tone.frequency.value = 1046 * ratio;
    part.gain.value = level;
    tone.connect(part).connect(gain);
    tone.start(at);
    tone.stop(at + 0.95);
  });
}

function wail(): void {
  if (!context || context.state !== "running") return;

  const start = context.currentTime;

  for (let index = 0; index < 5; index += 1) strike(start + index * 0.16);
}

/*
 * Several alarms may ring (table calls, online
 * orders): the bell stops only when none still
 * wants it.
 */
const ringing = new Set<string>();

export function startSiren(owner = "calls"): void {
  ringing.add(owner);

  if (sirenTimer !== null) return;

  wail();
  sirenTimer = window.setInterval(wail, SIREN_MS);
}

export function stopSiren(owner = "calls"): void {
  ringing.delete(owner);

  if (sirenTimer === null || ringing.size) return;

  window.clearInterval(sirenTimer);
  sirenTimer = null;
}
