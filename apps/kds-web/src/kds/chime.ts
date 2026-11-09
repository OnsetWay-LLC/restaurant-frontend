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
