import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CircleAlert,
  CircleCheck,
  ExternalLink,
  LoaderCircle,
  MapPin,
} from "lucide-react";

import {
  Input,
} from "../../components/input";

import {
  cn,
} from "../../lib/cn";

import {
  googleMapsUrlOf,
  isValidMapPoint,
  parseMapLink,
  roundCoordinate,
  MapLinkResolveError,
  samePoint,
  type MapLinkErrorReason,
  type MapPoint,
} from "./map-link";

export interface MapLinkFieldLabels {
  label: string;
  placeholder: string;
  /*
   * What can be pasted.
   */
  helper: string;
  /*
   * Where to find the link (Share → Copy link).
   */
  howTo: string;
  resolving: string;
  /*
   * Before the numbers: "Location set:".
   */
  located: string;
  openInMaps: string;
  /*
   * The coordinates were changed by hand after
   * the link filled them.
   */
  editedByHand: string;
  errors: Record<MapLinkErrorReason, string>;
}

export interface MapLinkFieldProps {
  id: string;
  labels: MapLinkFieldLabels;

  /*
   * Called with a fresh position each time a
   * NEW link is read (never on blur of the
   * same link), so hand edits are kept.
   */
  onLocate: (point: MapPoint) => void;

  /*
   * maps.app.goo.gl links need the server
   * (CORS). Throw MapLinkResolveError to say
   * why it failed. Missing = "unreachable".
   */
  resolveShortLink?: (url: string, signal: AbortSignal) => Promise<MapPoint>;

  /*
   * What the coordinate inputs hold now: when
   * it differs from the link's point, the
   * success line turns into "edited by hand".
   */
  current?: MapPoint | null;

  disabled?: boolean;
  className?: string;

  /*
   * Typing pause before reading (paste and
   * blur read at once).
   */
  debounceMs?: number;
}

type Status =
  | { kind: "idle" }
  | { kind: "resolving" }
  | { kind: "located"; point: MapPoint }
  | { kind: "error"; reason: MapLinkErrorReason };

/*
 * ==========================================
 * GOOGLE MAPS LINK → COORDINATES
 * ==========================================
 *
 * Paste a Google Maps link (short link, full
 * link, embed iframe or "lat, lng"): the
 * position is read and handed to onLocate.
 * Full links are read here without any call;
 * only short links go to resolveShortLink.
 * Words come from the app (labels).
 */
export function MapLinkField({
  id,
  labels,
  onLocate,
  resolveShortLink,
  current,
  disabled,
  className,
  debounceMs = 700,
}: MapLinkFieldProps) {
  const [
    text,
    setText,
  ] =
    useState("");

  const [
    status,
    setStatus,
  ] =
    useState<Status>({
      kind: "idle",
    });

  /*
   * The text already read: blur or a second
   * pass over the same link does nothing.
   */
  const lastRead =
    useRef<string | null>(null);

  const pasted =
    useRef(false);

  const timer =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const inFlight =
    useRef<AbortController | null>(null);

  const latest =
    useRef({
      onLocate,
      resolveShortLink,
    });

  useEffect(() => {
    latest.current = {
      onLocate,
      resolveShortLink,
    };
  }, [onLocate, resolveShortLink]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      inFlight.current?.abort();
    },
    [],
  );

  const locate = (point: MapPoint) => {
    const rounded = {
      latitude: roundCoordinate(point.latitude),
      longitude: roundCoordinate(point.longitude),
    };

    if (!isValidMapPoint(rounded.latitude, rounded.longitude)) {
      setStatus({ kind: "error", reason: "outOfRange" });

      return;
    }

    setStatus({ kind: "located", point: rounded });
    latest.current.onLocate(rounded);
  };

  async function read(value: string) {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    const trimmed = value.trim();

    if (trimmed === lastRead.current) return;

    lastRead.current = trimmed;
    inFlight.current?.abort();
    inFlight.current = null;

    const parsed = parseMapLink(trimmed);

    switch (parsed.kind) {
      case "empty":
        setStatus({ kind: "idle" });

        return;

      case "point":
        locate(parsed);

        return;

      case "short":
        break;

      default:
        setStatus({ kind: "error", reason: parsed.kind });

        return;
    }

    const resolver = latest.current.resolveShortLink;

    if (!resolver) {
      lastRead.current = null;
      setStatus({ kind: "error", reason: "unreachable" });

      return;
    }

    const controller = new AbortController();

    inFlight.current = controller;
    setStatus({ kind: "resolving" });

    try {
      const point = await resolver(parsed.url, controller.signal);

      if (controller.signal.aborted) return;

      locate(point);
    } catch (error) {
      if (controller.signal.aborted) return;

      const reason = error instanceof MapLinkResolveError ? error.reason : "unreachable";

      // let blur / paste try again after a network problem
      if (reason === "unreachable") lastRead.current = null;

      setStatus({ kind: "error", reason });
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
    }
  }

  const onChange = (value: string) => {
    setText(value);

    if (timer.current) clearTimeout(timer.current);

    if (pasted.current) {
      pasted.current = false;
      void read(value);

      return;
    }

    if (!value.trim()) {
      void read("");

      return;
    }

    timer.current = setTimeout(() => {
      void read(value);
    }, debounceMs);
  };

  const editedByHand =
    status.kind === "located" &&
    current !== undefined &&
    !samePoint(current, status.point);

  const helperId = `${id}-helper`;
  const statusId = `${id}-status`;

  return (
    <div
      className={cn(
        "grid gap-2",
        className,
      )}
    >
      <label
        htmlFor={id}
        className="type-label font-medium text-fg"
      >
        {labels.label}
      </label>

      <Input
        id={id}
        // text, not url: an iframe snippet must not trip the form's
        // native URL check; plaintext bidi shows a link left-to-right
        // inside an RTL page while the pin icon stays at the start
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        value={text}
        placeholder={labels.placeholder}
        startIcon={<MapPin />}
        isInvalid={status.kind === "error"}
        aria-describedby={`${helperId} ${statusId}`}
        className="[unicode-bidi:plaintext]"
        onPaste={() => {
          pasted.current = true;
        }}
        onKeyDown={(event) => {
          // Enter reads the link instead of sending the form
          if (event.key === "Enter") {
            event.preventDefault();
            void read(text);
          }
        }}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => void read(text)}
      />

      <div
        id={statusId}
        aria-live="polite"
        className="empty:hidden"
      >
        {status.kind === "resolving" && (
          <p className="flex items-center gap-1.5 type-caption text-fg-secondary">
            <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin" />
            {labels.resolving}
          </p>
        )}

        {status.kind === "located" && (
          <p
            className={cn(
              "flex flex-wrap items-center gap-x-2 gap-y-1 type-caption",
              editedByHand ? "text-fg-muted" : "text-success",
            )}
          >
            <span className="flex items-center gap-1.5">
              {editedByHand ? (
                <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              ) : (
                <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
              )}
              {editedByHand ? (
                labels.editedByHand
              ) : (
                <span>
                  {labels.located}{" "}
                  <bdi dir="ltr" className="font-medium tabular-nums">
                    {status.point.latitude.toFixed(6)}, {status.point.longitude.toFixed(6)}
                  </bdi>
                </span>
              )}
            </span>

            <a
              href={googleMapsUrlOf(status.point)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-brand-primary underline-offset-2 hover:underline focus-visible:underline"
            >
              {labels.openInMaps}
              <ExternalLink aria-hidden="true" className="size-3.5 rtl:-scale-x-100" />
            </a>
          </p>
        )}

        {status.kind === "error" && (
          <p
            role="alert"
            className="flex items-start gap-1.5 type-caption text-danger"
          >
            <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
            {labels.errors[status.reason]}
          </p>
        )}
      </div>

      <div
        id={helperId}
        className="grid gap-0.5 type-caption text-fg-muted"
      >
        <p>{labels.helper}</p>
        <p>{labels.howTo}</p>
      </div>
    </div>
  );
}
