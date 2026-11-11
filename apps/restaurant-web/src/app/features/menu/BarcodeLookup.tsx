import {
  useState,
} from "react";

import {
  ScanBarcode,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Input,
} from "@onsetway/ui";

import {
  BARCODE_MAX,
  cleanBarcode,
  lookupBarcode,
  lookupPath,
} from "./barcode-lookup";

/*
 * "Find by barcode" on the items and combos
 * lists: scan or type, then open the item or
 * combo that has it.
 */
export function BarcodeLookup() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const navigate =
    useNavigate();

  const showError =
    useErrorToast();

  const [
    text,
    setText,
  ] =
    useState("");

  const [
    busy,
    setBusy,
  ] =
    useState(false);

  const [
    missing,
    setMissing,
  ] =
    useState<string | null>(null);

  const find =
    async () => {
      const barcode = cleanBarcode(text);

      if (!barcode) return;

      setBusy(true);
      setMissing(null);

      try {
        const path = lookupPath(await lookupBarcode(barcode));

        if (path) navigate(path);
        else setMissing(barcode);
      } catch (error) {
        showError(error);
      } finally {
        setBusy(false);
      }
    };

  return (
    <form
      role="search"
      aria-label={t("lookup.label")}
      className="flex max-w-md flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        void find();
      }}
    >
      <div className="flex items-center gap-2">
        <span className="relative min-w-0 flex-1">
          <ScanBarcode
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
          />
          <Input
            aria-label={t("lookup.label")}
            placeholder={t("lookup.placeholder")}
            dir="ltr"
            inputMode="text"
            autoComplete="off"
            maxLength={BARCODE_MAX}
            className="ps-9"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setMissing(null);
            }}
          />
        </span>
        <Button
          type="submit"
          variant="outline"
          disabled={busy || !cleanBarcode(text)}
        >
          {t("lookup.find")}
        </Button>
      </div>
      <p
        role="status"
        className="type-caption text-fg-secondary"
      >
        {missing ? t("lookup.notFound", { barcode: missing }) : ""}
      </p>
    </form>
  );
}
