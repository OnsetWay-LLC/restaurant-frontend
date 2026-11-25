import {
  playGuestChime,
  unlockGuestChime,
} from "./guest-chime";

import {
  buzz,
} from "./order-progress-logic";

/*
 * ==========================================
 * THE PAGER ALERT (ring + buzz until seen)
 * ==========================================
 *
 * Like a restaurant pager: once the order is
 * ready the phone rings and buzzes every few
 * seconds until the guest touches the screen
 * (or ~25 s pass).
 *
 * - Sound: a real audio clip made here (an
 *   <audio> element plays even when an iPhone
 *   is on silent, Web Audio doesn't); Web Audio
 *   is the fallback.
 * - Buzz: navigator.vibrate (Android). Safari
 *   has no vibrate; iOS 18 gives a haptic tick
 *   when a "switch" checkbox is toggled, so a
 *   hidden one is clicked each round.
 * The "alert me" tap unlocks both (a phone
 * only allows sound after a tap).
 */
const ROUND_MS = 3500;
const MAX_ROUNDS = 7;
const PATTERN = [400, 150, 400, 150, 600];

let clip: HTMLAudioElement | null = null;
let haptic: HTMLLabelElement | null = null;
let timer = 0;
let rounds = 0;
let stopOnTouch: (() => void) | null = null;

/*
 * The chime as a WAV file (mono, 16-bit):
 * twice "ding-dong-ding".
 */
function chimeWav(): string {
  const rate = 22050;
  const notes = [880, 660, 1320];
  const noteLength = 0.25;
  const total = Math.ceil(rate * (0.9 + notes.length * noteLength + 0.1));
  const samples = new Int16Array(total);

  [0, 0.9].forEach((offset) => {
    notes.forEach((frequency, index) => {
      const start = Math.floor((offset + index * noteLength) * rate);
      const length = Math.floor(noteLength * rate);

      for (let i = 0; i < length && start + i < total; i += 1) {
        const t = i / rate;
        const envelope = Math.min(1, t / 0.02) * Math.exp(-t * 9);

        samples[start + i] += Math.round(Math.sin(2 * Math.PI * frequency * t) * envelope * 0.6 * 32767);
      }
    });
  });

  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));

  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, sample, true));

  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return `data:audio/wav;base64,${btoa(binary)}`;
}

function hapticSwitch(): HTMLLabelElement | null {
  if (haptic) return haptic;

  try {
    const label = document.createElement("label");
    const input = document.createElement("input");

    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;inset-inline-start:-9999px";
    label.appendChild(input);
    document.body.appendChild(label);
    haptic = label;
  } catch {
    haptic = null;
  }

  return haptic;
}

function tick(pattern: readonly number[]): void {
  buzz(pattern);

  try {
    hapticSwitch()?.click();
  } catch {
    // no haptic on this browser
  }
}

function ring(): void {
  if (clip) {
    clip.currentTime = 0;
    void clip.play().catch(() => playGuestChime());

    return;
  }

  playGuestChime();
}

/*
 * The "alert me" tap: unlock sound and buzz,
 * and give a short test so the guest knows it
 * works.
 */
export function armGuestAlert(): void {
  unlockGuestChime();

  try {
    clip = clip ?? new Audio(chimeWav());
    clip.volume = 1;

    // Unlock inside the tap with a muted play.
    clip.muted = true;
    void clip
      .play()
      .then(() => {
        clip?.pause();

        if (clip) {
          clip.muted = false;
          clip.currentTime = 0;
        }
      })
      .catch(() => {
        if (clip) clip.muted = false;
      });
  } catch {
    clip = null;
  }

  tick([80]);
}

export function stopReadyAlert(): void {
  window.clearInterval(timer);
  timer = 0;
  rounds = 0;

  if (stopOnTouch) {
    window.removeEventListener("pointerdown", stopOnTouch);
    stopOnTouch = null;
  }

  clip?.pause();
}

/*
 * Ready: ring and buzz now, then every few
 * seconds until the guest touches the screen.
 */
export function startReadyAlert(): void {
  stopReadyAlert();
  rounds = 1;
  ring();
  tick(PATTERN);

  timer = window.setInterval(() => {
    rounds += 1;

    if (rounds > MAX_ROUNDS) {
      stopReadyAlert();

      return;
    }

    ring();
    tick(PATTERN);
  }, ROUND_MS);

  stopOnTouch = () => stopReadyAlert();
  // Let the tap that may come right away (the same frame) pass first.
  window.setTimeout(() => stopOnTouch && window.addEventListener("pointerdown", stopOnTouch, { once: true }), 300);
}
