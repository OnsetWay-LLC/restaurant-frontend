import type {
  ReactNode,
} from "react";

/*
 * ==========================================
 * TOAST STORE
 * ==========================================
 *
 * toast.success("Role assigned")
 * toast.error("Couldn't save", { description })
 *
 * - newest on top, at most MAX_TOASTS visible
 * - auto-dismiss after `duration` ms (the
 *   viewport pauses it while hovered)
 */
export type ToastTone = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: ReactNode;
  description?: ReactNode;
  duration: number;
}

export interface ToastOptions {
  description?: ReactNode;
  duration?: number;
}

export const MAX_TOASTS = 3;

export const DEFAULT_TOAST_DURATION = 4_000;

let toasts: ToastItem[] = [];

let nextId = 1;

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): ToastItem[] {
  return toasts;
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((item) => item.id !== id);
  emit();
}

export function clearToasts(): void {
  toasts = [];
  emit();
}

function show(tone: ToastTone, title: ReactNode, options: ToastOptions = {}): number {
  const id = nextId++;

  toasts = [
    {
      id,
      tone,
      title,
      description: options.description,
      duration: options.duration ?? DEFAULT_TOAST_DURATION,
    },
    ...toasts,
  ].slice(0, MAX_TOASTS);

  emit();

  return id;
}

export const toast = {
  success: (title: ReactNode, options?: ToastOptions) => show("success", title, options),
  error: (title: ReactNode, options?: ToastOptions) => show("error", title, options),
  /*
   * Done, but with a catch (e.g. the user was
   * added, the email didn't go out).
   */
  warning: (title: ReactNode, options?: ToastOptions) => show("warning", title, options),
  info: (title: ReactNode, options?: ToastOptions) => show("info", title, options),
  dismiss: dismissToast,
};
