import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type {
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";

import * as DialogPrimitive
  from "@radix-ui/react-dialog";

import {
  Maximize2,
  Minus,
  Plus,
  X,
} from "lucide-react";

import {
  IconButton,
} from "../../components/icon-button";

/*
 * ==========================================
 * ZOOM VIEWER (full screen, zoom and pan)
 * ==========================================
 *
 * Shows something at its real size on the
 * whole screen — e.g. the printed menu's
 * pages — with zoom in / out, "fit", and
 * moving around by dragging, Ctrl + wheel or
 * two fingers.
 *
 * <ZoomViewer open={open} onOpenChange={setOpen}
 *   title="Printed menu" labels={…} actions={<Print/>}>
 *   <Pages />
 * </ZoomViewer>
 */
export interface ZoomViewerLabels {
  close: string;
  zoomIn: string;
  zoomOut: string;
  fit: string;
}

export interface ZoomViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  labels: ZoomViewerLabels;
  children: ReactNode;

  /*
   * Extra buttons at the end of the toolbar.
   */
  actions?: ReactNode;
}

const MIN = 0.2;
const MAX = 3;
const STEP = 1.25;

function clamp(value: number): number {
  return Math.min(MAX, Math.max(MIN, value));
}

export function ZoomViewer({ open, onOpenChange, title, labels, children, actions }: ZoomViewerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col outline-none data-[state=open]:animate-overlay-in motion-reduce:animate-none"
        >
          <Stage title={title} labels={labels} actions={actions}>
            {children}
          </Stage>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Stage({ title, labels, actions, children }: Omit<ZoomViewerProps, "open" | "onOpenChange">) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState<number | null>(null);
  const [fit, setFit] = useState(1);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const scale = zoom ?? fit;

  /*
   * The content's own size, and the zoom that
   * makes it fit the screen's width.
   */
  useLayoutEffect(() => {
    const box = scroller.current;
    const inner = content.current;

    if (!box || !inner || typeof ResizeObserver === "undefined") {
      return;
    }

    const measure = () => {
      const width = inner.offsetWidth;
      const height = inner.offsetHeight;

      setNatural({ width, height });
      setFit(width ? clamp(Math.min(1, (box.clientWidth - 32) / width)) : 1);
    };

    const observer = new ResizeObserver(measure);

    observer.observe(box);
    observer.observe(inner);
    measure();

    return () => observer.disconnect();
  }, []);

  /*
   * Zoom around a point on screen, keeping
   * what's under it in place.
   */
  const zoomTo = useCallback(
    (next: number, at?: { x: number; y: number }) => {
      const box = scroller.current;
      const target = clamp(next);

      if (!box) {
        setZoom(target);
        return;
      }

      const rect = box.getBoundingClientRect();
      const pointX = (at?.x ?? rect.left + rect.width / 2) - rect.left;
      const pointY = (at?.y ?? rect.top + rect.height / 2) - rect.top;
      const ratio = target / scale;
      const left = (box.scrollLeft + pointX) * ratio - pointX;
      const top = (box.scrollTop + pointY) * ratio - pointY;

      setZoom(target);
      requestAnimationFrame(() => box.scrollTo({ left, top }));
    },
    [scale],
  );

  useEffect(() => {
    const box = scroller.current;

    if (!box) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();
      zoomTo(scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1), { x: event.clientX, y: event.clientY });
    };

    box.addEventListener("wheel", onWheel, { passive: false });

    return () => box.removeEventListener("wheel", onWheel);
  }, [scale, zoomTo]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = scroller.current;

    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];

      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: scale };
      drag.current = null;
      return;
    }

    if (box && event.pointerType === "mouse" && event.button === 0) {
      drag.current = { x: event.clientX, y: event.clientY, left: box.scrollLeft, top: box.scrollTop };
      box.setPointerCapture(event.pointerId);
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = scroller.current;

    if (!pointers.current.has(event.pointerId)) {
      return;
    }

    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);

      zoomTo(pinch.current.zoom * (distance / pinch.current.distance), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      return;
    }

    if (box && drag.current) {
      box.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
      box.scrollTop = drag.current.top - (event.clientY - drag.current.y);
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    drag.current = null;

    if (pointers.current.size < 2) {
      pinch.current = null;
    }
  };

  const width = natural.width * scale;
  const height = natural.height * scale;

  return (
    <>
      <div className="flex items-center gap-1.5 bg-surface px-3 py-2 shadow-md sm:px-4">
        <DialogPrimitive.Title className="min-w-0 flex-1 truncate type-label font-bold text-fg">{title}</DialogPrimitive.Title>

        <div className="flex items-center gap-1 rounded-full bg-surface-muted p-1">
          <IconButton size="sm" variant="ghost" aria-label={labels.zoomOut} onClick={() => zoomTo(scale / STEP)} disabled={scale <= MIN} icon={<Minus className="size-4" />} />
          <span aria-live="polite" className="w-12 text-center type-caption font-semibold text-fg tabular-nums" dir="ltr">
            {Math.round(scale * 100)}%
          </span>
          <IconButton size="sm" variant="ghost" aria-label={labels.zoomIn} onClick={() => zoomTo(scale * STEP)} disabled={scale >= MAX} icon={<Plus className="size-4" />} />
          <IconButton size="sm" variant="ghost" aria-label={labels.fit} onClick={() => setZoom(null)} aria-pressed={zoom === null} icon={<Maximize2 className="size-4" />} />
        </div>

        {actions}

        <DialogPrimitive.Close asChild>
          <IconButton size="sm" variant="ghost" aria-label={labels.close} icon={<X className="size-4" />} />
        </DialogPrimitive.Close>
      </div>

      <div
        ref={scroller}
        dir="ltr"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={"relative min-h-0 flex-1 cursor-grab touch-pan-x touch-pan-y overflow-auto active:cursor-grabbing"}
      >
        <div className="mx-auto py-6" style={{ width: Math.max(width, 1), height: height + 48 }}>
          <div ref={content} className="w-max origin-top-left" style={{ transform: `scale(${scale})` }}>
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
