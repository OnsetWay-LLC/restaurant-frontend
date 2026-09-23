import {
  useState,
} from "react";

import {
  Copy,
  Eye,
  EyeOff,
} from "lucide-react";

import {
  QRCodeSVG,
} from "qrcode.react";

import {
  useTranslation,
} from "@onsetway/i18n";

export interface MfaSetupQrProps {
  otpauthUri:
    string;

  manualEntryKey:
    string;

  issuer:
    string;

  accountLabel:
    string;
}

export function MfaSetupQr({
  otpauthUri,

  manualEntryKey,

  issuer,

  accountLabel,
}: MfaSetupQrProps) {
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  const [
    showManualKey,
    setShowManualKey,
  ] =
    useState(false);

  const [
    copied,
    setCopied,
  ] =
    useState(false);

  async function handleCopy() {
    try {
      await navigator
        .clipboard
        .writeText(
          manualEntryKey,
        );

      setCopied(
        true,
      );

      window.setTimeout(
        () => {
          setCopied(
            false,
          );
        },
        2000,
      );
    } catch {
      setCopied(
        false,
      );
    }
  }

  return (
    <div
      className="
        grid
        gap-4

        rounded-input

        border
        border-border/70

        bg-surface-muted/30

        p-4

        sm:grid-cols-[9.5rem_minmax(0,1fr)]
        sm:items-center
      "
    >
      {/* ==================================
          QR CODE
         ================================== */}
      <div
        className="
          flex
          justify-center
        "
      >
        <div
          className="
            rounded-[1rem]

            border
            border-border/60

            bg-white

            p-3

            shadow-[0_6px_22px_rgba(17,17,17,0.08)]
          "
        >
          <QRCodeSVG
            value={
              otpauthUri
            }

            size={
              132
            }

            level="M"

            bgColor="#FFFFFF"

            fgColor="#111111"

            title={
              tAuth(
                "mfaSetup.qrAriaLabel",
              )
            }
          />
        </div>
      </div>

      {/* ==================================
          QR DETAILS
         ================================== */}
      <div
        className="
          min-w-0

          space-y-3

          text-start
        "
      >
        {/* Account */}
        <div>
          <p
            className="
              type-caption
              font-medium

              text-fg-muted
            "
          >
            {issuer}
          </p>

          <p
            className="
              mt-1

              truncate

              type-body-sm
              font-semibold

              text-fg
            "
          >
            {accountLabel}
          </p>
        </div>

        {/* Divider */}
        <div
          className="
            h-px
            w-full

            bg-border/60
          "
        />

        {/* ==================================
            MANUAL SETUP TOGGLE
           ================================== */}
        <button
          type="button"

          onClick={() =>
            setShowManualKey(
              (
                current,
              ) =>
                !current,
            )
          }

          aria-expanded={
            showManualKey
          }

          className="
            flex
            w-full

            items-center
            justify-between
            gap-3

            rounded-button

            py-1

            text-start

            type-body-sm
            font-medium

            text-fg-secondary

            transition-colors

            hover:text-fg

            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          <span>
            {tAuth(
              "mfaSetup.cantScan",
            )}
          </span>

          {showManualKey ? (
            <EyeOff
              aria-hidden="true"

              className="
                size-4
                shrink-0

                text-fg-muted
              "
            />
          ) : (
            <Eye
              aria-hidden="true"

              className="
                size-4
                shrink-0

                text-fg-muted
              "
            />
          )}
        </button>

        {/* ==================================
            MANUAL SETUP KEY
           ================================== */}
        {showManualKey && (
          <div
            className="
              space-y-2
            "
          >
            <p
              className="
                type-caption

                text-fg-muted
              "
            >
              {tAuth(
                "mfaSetup.manualKeyLabel",
              )}
            </p>

            <div
              dir="ltr"

              className="
                flex
                min-h-10

                items-center
                gap-2

                rounded-input

                border
                border-border/80

                bg-surface

                px-2
                py-1.5
              "
            >
              <code
                className="
                  min-w-0
                  flex-1

                  break-all

                  px-1

                  text-[0.78rem]
                  font-semibold

                  tracking-[0.08em]

                  text-fg
                "
              >
                {manualEntryKey}
              </code>

              <button
                type="button"

                onClick={() => {
                  void handleCopy();
                }}

                aria-label={
                  tAuth(
                    "mfaSetup.copySetupKey",
                  )
                }

                className="
                  flex
                  size-8
                  shrink-0

                  items-center
                  justify-center

                  rounded-button

                  text-fg-muted

                  transition-colors

                  hover:bg-surface-muted
                  hover:text-fg

                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-focus-ring
                "
              >
                <Copy
                  aria-hidden="true"

                  className="
                    size-4
                  "
                />
              </button>
            </div>

            {copied && (
              <p
                role="status"

                className="
                  type-caption

                  text-success
                "
              >
                {tAuth(
                  "mfaSetup.copied",
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}