import {
  useState,
  type ReactElement,
} from "react";

import {
  Eye,
  EyeOff,
} from "lucide-react";

import {
  IconButton,
} from "../icon-button";

import {
  Input,
  type InputProps,
} from "./Input";

export type PasswordInputProps =
  Omit<
    InputProps,
    "type"
  >
  & {
    showLabel: string;

    hideLabel: string;

    /*
     * Extra icon buttons before the eye,
     * e.g. "Generate" and "Copy".
     */
    actions?: ReactElement[];

    /*
     * Controlled reveal (e.g. show a freshly
     * generated password). Uncontrolled when
     * omitted.
     */
    revealed?: boolean;

    onRevealedChange?: (revealed: boolean) => void;
  };

/*
 * ==========================================
 * PASSWORD INPUT
 * ==========================================
 *
 * Input + show / hide button (+ optional
 * actions). A password is always typed
 * left-to-right, so the whole control is
 * LTR (also in Arabic): the text and the
 * buttons never overlap.
 */
export function PasswordInput({
  showLabel,
  hideLabel,
  actions = [],
  revealed,
  onRevealedChange,
  style,
  ...props
}: PasswordInputProps) {
  const [
    localRevealed,
    setLocalRevealed,
  ] =
    useState(false);

  const isRevealed =
    revealed ?? localRevealed;

  function toggle() {
    const next =
      !isRevealed;

    setLocalRevealed(next);

    onRevealedChange?.(next);
  }

  /*
   * Room for every button (2.25rem each).
   */
  const buttonCount =
    actions.length + 1;

  return (
    <div
      dir="ltr"
      className="relative"
    >
      <Input
        {...props}
        type={
          isRevealed
            ? "text"
            : "password"
        }
        spellCheck={false}
        autoCapitalize="off"
        style={{
          paddingInlineEnd: `${buttonCount * 2.25 + 0.5}rem`,
          ...style,
        }}
      />

      <div
        className="
          absolute
          inset-y-0
          end-1

          flex
          items-center
          gap-0.5
        "
      >
        {actions}

        <IconButton
          size="sm"
          variant="ghost"
          aria-label={
            isRevealed
              ? hideLabel
              : showLabel
          }
          aria-pressed={isRevealed}
          disabled={props.disabled}
          onClick={toggle}
          icon={
            isRevealed ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )
          }
        />
      </div>
    </div>
  );
}
