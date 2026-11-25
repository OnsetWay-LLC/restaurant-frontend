/*
 * ==========================================
 * THE ORDER-READY SOUND (like the KDS chime)
 * ==========================================
 *
 * Tones made in the browser (no file to load).
 * A phone only plays sound after a tap, so the
 * "alert me" button unlocks it once (a silent
 * blip + resume) and it stays unlocked while
 * the page is open.
 */
let context: AudioContext | null = null;

export function unlockGuestChime(): boolean {
  try {
    const Audio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!Audio) return false;

    context = context ?? new Audio();
    void context.resume();

    // A silent blip inside the tap: iOS only unlocks on a played sound.
    const blip = context.createOscillator();
    const gain = context.createGain();

    gain.gain.value = 0.0001;
    blip.connect(gain).connect(context.destination);
    blip.start();
    blip.stop(context.currentTime + 0.05);

    return true;
  } catch {
    return false;
  }
}

export function guestChimeUnlocked(): boolean {
  return context !== null;
}

export function playGuestChime(): void {
  if (!context) return;

  if (context.state !== "running") void context.resume();

  const start = context.currentTime + 0.05;

  // Twice "ding-dong-ding", easy to hear across a room.
  [0, 0.9].forEach((offset) => {
    [880, 660, 1320].forEach((frequency, index) => {
      const tone = context!.createOscillator();
      const gain = context!.createGain();
      const at = start + offset + index * 0.25;

      tone.type = "sine";
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.23);
      tone.connect(gain).connect(context!.destination);
      tone.start(at);
      tone.stop(at + 0.25);
    });
  });
}
