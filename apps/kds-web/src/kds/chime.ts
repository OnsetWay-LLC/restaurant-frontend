/*
 * ==========================================
 * THE NEW-TICKET CHIME
 * ==========================================
 *
 * Three short tones made in the browser (no file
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

  [660, 880, 1320].forEach((frequency, index) => {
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

/*
 * ==========================================
 * THE RUSH SIREN
 * ==========================================
 *
 * A loud two-tone wail, again and again, until
 * the rush is acknowledged at this screen.
 */
const SIREN_MS = 1_600;

let siren: number | null = null;

function wail(): void {
  if (!context || context.state !== "running") return;

  const start = context.currentTime;

  [0, 0.4, 0.8].forEach((offset, index) => {
    const tone = context!.createOscillator();
    const gain = context!.createGain();
    const at = start + offset;

    tone.type = "square";
    tone.frequency.setValueAtTime(index % 2 ? 620 : 940, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.25, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.36);
    tone.connect(gain).connect(context!.destination);
    tone.start(at);
    tone.stop(at + 0.38);
  });
}

export function startRushSiren(): void {
  if (siren !== null) return;

  wail();
  siren = window.setInterval(wail, SIREN_MS);
}

export function stopRushSiren(): void {
  if (siren === null) return;

  window.clearInterval(siren);
  siren = null;
}
