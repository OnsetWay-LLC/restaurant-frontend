import {
  lazy,
  Suspense,
  useEffect,
  useState,
} from "react";

import {
  Crosshair,
  Link2,
  Loader2,
  MapPinCheck,
} from "lucide-react";

import {
  lastPlace,
  locate,
  type LocateFailure,
  type Place,
} from "./geo";

import {
  pointOfMapLink,
  type MapLinkFailure,
} from "./store-api";

import {
  type CartAddress,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  fieldClass,
  Notice,
  primaryClass,
  Skeleton,
  softClass,
} from "./store-ui";

const PinMap = lazy(() => import("./PinMap"));

/*
 * ==========================================
 * A DELIVERY ADDRESS (C1 §4 #12, §6 #22)
 * ==========================================
 *
 * The server needs the point on the map
 * (latitude/longitude are required): from the
 * device's location ("locate me"), a Google
 * Maps link the guest pastes (one a friend sent
 * on WhatsApp), or the pin the guest moves.
 * Without location access the guest still places
 * the pin by hand.
 */
export function AddressForm({
  initial,
  busy = false,
  error,
  submitLabel,
  onSubmit,
  onCancel,
  formId,
  hideSubmit = false,
  onReadyChange,
}: {
  // the page's own button sends the form (the checkout's "Next")
  formId?: string;
  hideSubmit?: boolean;
  onReadyChange?: (ready: boolean) => void;
  initial?: Partial<CartAddress> | null;
  busy?: boolean;
  error?: string | null;
  submitLabel: string;
  onSubmit: (address: CartAddress) => void;
  onCancel?: () => void;
}) {
  const { t } = useStoreText();
  const [label, setLabel] = useState(initial?.label ?? "");
  const [line1, setLine1] = useState(initial?.line1 ?? "");
  const [line2, setLine2] = useState(initial?.line2 ?? "");
  const [building, setBuilding] = useState(initial?.building ?? "");
  const [area, setArea] = useState(initial?.area ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [point, setPoint] = useState<Place | null>(initial?.latitude !== undefined && initial?.longitude !== undefined ? { latitude: initial.latitude, longitude: initial.longitude } : null);
  const [showMap, setShowMap] = useState(Boolean(point));
  const [locating, setLocating] = useState(false);
  const [where, setWhere] = useState<LocateFailure | null>(null);
  const [link, setLink] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkFailure, setLinkFailure] = useState<MapLinkFailure | null>(null);

  const fromLink = async (raw = link) => {
    if (!raw.trim() || linkBusy) return;

    setLinkBusy(true);
    setLinkFailure(null);

    const answer = await pointOfMapLink(raw.trim());

    setLinkBusy(false);

    if ("point" in answer) {
      setPoint(answer.point);
      setShowMap(true);
      setWhere(null);
      setLink("");
    } else {
      setLinkFailure(answer.failure);
    }
  };

  const useDevice = () => {
    setLocating(true);
    setWhere(null);

    locate()
      .then((place) => {
        setPoint(place);
        setShowMap(true);
      })
      .catch((failure: LocateFailure) => {
        setWhere(failure);
        // Let the guest place it by hand, starting from the last known place.
        setShowMap(true);
        setPoint((current) => current ?? lastPlace());
      })
      .finally(() => setLocating(false));
  };

  const ready = Boolean(line1.trim() && point);

  useEffect(() => {
    onReadyChange?.(ready);
  }, [ready, onReadyChange]);
  const clean = (value: string) => (value.trim() ? value.trim() : null);

  return (
    <form
      id={formId}
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();

        if (!ready || !point) return;

        onSubmit({ label: clean(label), line1: line1.trim(), line2: clean(line2), building: clean(building), area: clean(area), city: clean(city), notes: clean(notes), latitude: point.latitude, longitude: point.longitude });
      }}
    >
      <div className="space-y-2">
        <p className="font-semibold">{t("address.pinTitle")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={useDevice} disabled={locating} className={softClass}>
            {locating ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Crosshair aria-hidden="true" className="size-4" />}
            {t("address.useLocation")}
          </button>
          {!showMap && (
            <button type="button" onClick={() => { setShowMap(true); setPoint((current) => current ?? lastPlace()); }} className={softClass}>
              {t("address.pinByHand")}
            </button>
          )}
        </div>
        {where && <Notice tone="warn">{t(`address.locate.${where}`)}</Notice>}
        <div className="space-y-1">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <Link2 aria-hidden="true" className="size-4" />
            {t("address.mapLink")}
          </span>
          <div className="flex gap-2">
            <input
              value={link}
              onChange={(event) => setLink(event.target.value)}
              onPaste={(event) => {
                const pasted = event.clipboardData.getData("text");

                if (pasted.trim()) {
                  event.preventDefault();
                  setLink(pasted);
                  void fromLink(pasted);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void fromLink();
                }
              }}
              dir="ltr"
              inputMode="url"
              placeholder="https://maps.app.goo.gl/…"
              aria-label={t("address.mapLink")}
              aria-invalid={Boolean(linkFailure)}
              className={`${fieldClass} min-w-0 flex-1`}
            />
            <button type="button" onClick={() => void fromLink()} disabled={!link.trim() || linkBusy} className={`${softClass} h-12`}>
              {linkBusy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {t("address.mapLinkGo")}
            </button>
          </div>
          {linkFailure ? <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300">{t(`address.mapLinkError.${linkFailure}`)}</p> : <p className="text-xs text-(--mr-muted)">{t("address.mapLinkHint")}</p>}
        </div>
        {showMap && (
          <>
            <Suspense fallback={<Skeleton className="h-64" />}>
              <PinMap point={point} onChange={setPoint} label={t("address.mapLabel")} />
            </Suspense>
            <p className="flex items-center gap-1.5 text-xs text-(--mr-muted)">
              <MapPinCheck aria-hidden="true" className="size-4" />
              {point ? t("address.pinHint") : t("address.pinMissing")}
            </p>
          </>
        )}
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("address.line1")}</span>
        <input value={line1} onChange={(event) => setLine1(event.target.value)} maxLength={200} required autoComplete="address-line1" className={fieldClass} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("address.building")}</span>
          <input value={building} onChange={(event) => setBuilding(event.target.value)} maxLength={100} className={fieldClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("address.line2")}</span>
          <input value={line2} onChange={(event) => setLine2(event.target.value)} maxLength={200} autoComplete="address-line2" className={fieldClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("address.area")}</span>
          <input value={area} onChange={(event) => setArea(event.target.value)} maxLength={100} className={fieldClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("address.city")}</span>
          <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} autoComplete="address-level2" className={fieldClass} />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("address.label")}</span>
        <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={50} placeholder={t("address.labelHint")} className={fieldClass} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("address.notes")}</span>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={300} rows={2} className="w-full rounded-2xl bg-(--mr-bg) p-3 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)" />
      </label>

      {error && <Notice tone="error">{error}</Notice>}

      {!hideSubmit ? (
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className={`${softClass} h-14 flex-1`}>
            {t("common.cancel")}
          </button>
        )}
        <button type="submit" disabled={!ready || busy} className={`${primaryClass} flex-[2]`}>
          {busy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
          {submitLabel}
        </button>
      </div>
      ) : onCancel ? (
        <button type="button" onClick={onCancel} className={`${softClass} w-full`}>
          {t("common.cancel")}
        </button>
      ) : null}
      {!point && <p className="text-center text-xs text-(--mr-muted)">{t("address.needPin")}</p>}
    </form>
  );
}
