import {
  prefersReducedMotion,
} from "../shared/media";

import type {
  CartEffect,
} from "../branding/branding.types";

/*
 * ==========================================
 * "IT WENT INTO THE CART"
 * ==========================================
 *
 * A round copy of the item's picture leaves
 * the button the guest pressed and goes into
 * the cart, as the owner chose:
 *
 * arc   flies over in an arc and shrinks in
 * drop  rises above the bag, then falls in
 *
 * The cart then reacts (see CartBar). With
 * "reduce motion" only the reaction plays.
 */
export function flyToCart(
  stage: HTMLElement | null,
  from: HTMLElement | DOMRect | null,
  to: HTMLElement | null,
  picture: HTMLElement | null,
  effect: CartEffect = "arc",
  name = "",
): Promise<void> {
  const bounce = () => {
    if (!to) {
      return;
    }

    to.classList.remove("mr-pop");
    void to.offsetWidth;
    to.classList.add("mr-pop");
  };

  if (!stage || !from || !to || prefersReducedMotion() || typeof stage.animate !== "function") {
    bounce();

    return Promise.resolve();
  }

  const box = stage.getBoundingClientRect();
  // a rect when the button is already gone (the sheet closed)
  const start = from instanceof DOMRect ? from : from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  const size = effect === "showcase" ? 72 : 80;

  const x0 = start.left + start.width / 2 - box.left - size / 2;
  const y0 = start.top + start.height / 2 - box.top - size / 2;
  const x1 = end.left + end.width / 2 - box.left - size / 2;
  const y1 = end.top + end.height / 2 - box.top - size / 2;

  // the arc's peak sits above both ends
  const peakX = (x0 + x1) / 2;
  const peakY = Math.min(y0, y1) - 90;

  const ghost = document.createElement("div");

  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "absolute",
    left: "0",
    top: "0",
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "999px",
    overflow: "hidden",
    zIndex: "60",
    pointerEvents: "none",
    boxShadow: "0 10px 24px rgba(0,0,0,0.28)",
    border: "3px solid var(--mr-surface)",
    background: "var(--mr-primary)",
  });

  if (picture) {
    const copy = picture.cloneNode(true) as HTMLElement;

    Object.assign(copy.style, { width: "100%", height: "100%", objectFit: "cover", display: "block" });
    copy.removeAttribute("class");
    ghost.appendChild(copy);
  }

  stage.appendChild(ghost);

  const above = y1 - 170;
  const box2 = { w: box.width, h: box.height };
  const keyframes = pathFor(effect, { x0, y0, x1, y1, peakX, peakY, above, stage: box2, size });

  // the showcase shows the dish's name under it
  if (effect === "showcase" && name) {
    const label = document.createElement("div");

    label.textContent = name;
    Object.assign(label.style, {
      position: "absolute",
      insetInline: "-60px",
      top: "calc(100% + 10px)",
      textAlign: "center",
      font: "700 14px/1.2 var(--mr-font-item)",
      color: "var(--mr-text)",
      textShadow: "0 1px 0 var(--mr-bg)",
    });
    ghost.style.overflow = "visible";
    (ghost.firstElementChild as HTMLElement | null)?.style.setProperty("border-radius", "999px");
    ghost.appendChild(label);
  }

  // the tray: a serving tray under the dish
  if (effect === "tray") {
    const tray = document.createElement("div");

    Object.assign(tray.style, {
      position: "absolute",
      insetInline: "-18px",
      bottom: "-10px",
      height: "14px",
      borderRadius: "999px",
      background: "var(--mr-primary)",
      boxShadow: "0 8px 14px rgba(0,0,0,0.3)",
    });
    ghost.style.overflow = "visible";
    ghost.appendChild(tray);
  }

  const animation = ghost.animate(keyframes.frames, { duration: keyframes.duration, easing: keyframes.easing, fill: "forwards" });

  // the comet's tail: fading copies a beat behind
  const tail =
    effect === "comet"
      ? [1, 2, 3, 4].map((step) => {
          const copy = ghost.cloneNode(true) as HTMLElement;

          copy.style.opacity = String(0.5 - step * 0.1);
          copy.style.filter = `blur(${step}px)`;
          stage.insertBefore(copy, ghost);

          return copy.animate(keyframes.frames, { duration: keyframes.duration, easing: keyframes.easing, fill: "forwards", delay: step * 45 });
        })
      : [];

  tail.forEach((part) => void part.finished.then(() => (part.effect as KeyframeEffect | null)?.target?.remove()).catch(() => undefined));

  if (effect === "confetti") {
    void animation.finished.then(() => burst(stage, x1 + size / 2, y1 + size / 2)).catch(() => undefined);
  }

  return animation.finished
    .catch(() => undefined)
    .then(() => {
      ghost.remove();
      bounce();
    });
}

interface PathInput {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  peakX: number;
  peakY: number;
  above: number;
  size: number;
  stage: { w: number; h: number };
}

/*
 * The flight of each effect, as keyframes.
 */
function pathFor(effect: CartEffect, { x0, y0, x1, y1, peakX, peakY, above, size, stage }: PathInput): { frames: Keyframe[]; duration: number; easing: string } {
  const at = (x: number, y: number, rest = "") => `translate(${x}px, ${y}px) ${rest}`;

  switch (effect) {
    case "drop":
      return {
        frames: [
          { transform: at(x0, y0, "scale(0.5)"), opacity: 0.3 },
          { transform: at(x0, y0 - 20, "scale(1.1)"), opacity: 1, offset: 0.14 },
          { transform: at(x1, above, "scale(1) rotate(-8deg)"), offset: 0.5 },
          { transform: at(x1, above - 10, "scale(1.05) rotate(6deg)"), offset: 0.62 },
          { transform: at(x1, y1, "scale(0.3) rotate(0deg)"), opacity: 0.8 },
        ],
        duration: 980,
        easing: "cubic-bezier(0.5, 0, 0.6, 1)",
      };

    case "showcase": {
      // big in the middle of the screen, a beat, then into the cart
      const big = Math.min(stage.w * 0.5, 190) / size;
      const cx = stage.w / 2 - size / 2;
      const cy = stage.h * 0.38 - size / 2;

      return {
        frames: [
          { transform: at(x0, y0, "scale(0.5)"), opacity: 0.2 },
          { transform: at(cx, cy, `scale(${big}) rotate(-6deg)`), opacity: 1, offset: 0.32 },
          { transform: at(cx, cy, `scale(${big * 1.05}) rotate(4deg)`), offset: 0.5 },
          { transform: at(cx, cy, `scale(${big}) rotate(0deg)`), offset: 0.62 },
          { transform: at(x1, y1, "scale(0.2)"), opacity: 0.7 },
        ],
        duration: 1600,
        easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      };
    }

    case "hops": {
      const frames: Keyframe[] = [{ transform: at(x0, y0, "scale(0.6)"), opacity: 0.4 }];
      const hops = 3;

      for (let hop = 1; hop <= hops; hop += 1) {
        const x = x0 + ((x1 - x0) * hop) / hops;
        const y = y0 + ((y1 - y0) * hop) / hops;
        const midX = x0 + ((x1 - x0) * (hop - 0.5)) / hops;
        const midY = Math.min(y, y0 + ((y1 - y0) * (hop - 0.5)) / hops) - 110 / hop;

        frames.push({ transform: at(midX, midY, "scale(1) rotate(10deg)"), opacity: 1, offset: (hop - 0.5) / hops });
        frames.push({ transform: at(x, y, `scale(${hop === hops ? 0.25 : 0.9}, ${hop === hops ? 0.25 : 0.75})`), offset: hop / hops });
      }

      return { frames, duration: 1250, easing: "linear" };
    }

    case "whirl": {
      // a spiral around the line to the cart
      const frames: Keyframe[] = [];
      const steps = 14;

      for (let step = 0; step <= steps; step += 1) {
        const t = step / steps;
        const radius = (1 - t) * 70;
        const angle = t * Math.PI * 4;

        frames.push({
          transform: at(x0 + (x1 - x0) * t + Math.cos(angle) * radius, y0 + (y1 - y0) * t + Math.sin(angle) * radius, `rotate(${t * 720}deg) scale(${1.1 - t * 0.85})`),
          opacity: step === 0 ? 0.4 : 1 - t * 0.3,
          offset: t,
        });
      }

      return { frames, duration: 1100, easing: "cubic-bezier(0.4, 0, 0.6, 1)" };
    }

    case "tray":
      return {
        frames: [
          { transform: at(x0, y0, "scale(0.6)"), opacity: 0.4 },
          { transform: at(x0, y0 - 40, "scale(1.15)"), opacity: 1, offset: 0.22 },
          { transform: at(x0, y0 - 30, "scale(1.15)"), offset: 0.34 },
          { transform: at(x1, y0 - 30, "scale(1.05)"), offset: 0.7 },
          { transform: at(x1, y1, "scale(0.3)"), opacity: 0.8 },
        ],
        duration: 1300,
        easing: "cubic-bezier(0.45, 0, 0.3, 1)",
      };

    default:
      // arc, comet, confetti
      return {
        frames: [
          { transform: at(x0, y0, "scale(0.5)"), opacity: 0.3 },
          { transform: at(x0, y0 - 14, "scale(1.12)"), opacity: 1, offset: 0.16 },
          { transform: at(peakX, peakY, "scale(0.9) rotate(180deg)"), offset: 0.58 },
          { transform: at(x1, y1, "scale(0.22) rotate(360deg)"), opacity: 0.7 },
        ],
        duration: effect === "comet" ? 900 : 820,
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
      };
  }
}

/*
 * Confetti in the menu's colors where the
 * dish landed.
 */
function burst(stage: HTMLElement, x: number, y: number) {
  for (let index = 0; index < 18; index += 1) {
    const bit = document.createElement("span");
    const angle = (index / 18) * Math.PI * 2;
    const reach = 50 + (index % 3) * 22;

    Object.assign(bit.style, {
      position: "absolute",
      left: `${x}px`,
      top: `${y}px`,
      width: index % 3 ? "7px" : "5px",
      height: index % 3 ? "7px" : "11px",
      borderRadius: index % 3 ? "999px" : "2px",
      background: index % 2 ? "var(--mr-accent)" : "var(--mr-primary)",
      zIndex: "61",
      pointerEvents: "none",
    });
    stage.appendChild(bit);

    bit
      .animate(
        [
          { transform: "translate(-50%, -50%) scale(0.4)", opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach - 30}px)) rotate(${index * 40}deg)`, opacity: 0 },
        ],
        { duration: 750, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "forwards" },
      )
      .finished.then(() => bit.remove())
      .catch(() => bit.remove());
  }
}

