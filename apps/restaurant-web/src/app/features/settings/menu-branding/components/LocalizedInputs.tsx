import type {
  ReactNode,
} from "react";

import {
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import type {
  LocalizedText,
} from "@onsetway/menu-renderer";

import {
  Input,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * One field per menu language (welcome line,
 * address, the name on the menu…).
 */
export interface LocalizedInputsProps {
  id: string;
  label: string;
  hint: string;
  value: LocalizedText;
  max: number;
  onChange: (next: LocalizedText) => void;

  /*
   * Grey text in an empty field, per language
   * (e.g. the restaurant's registered name).
   */
  placeholder?: (code: string) => string | undefined;
  children?: ReactNode;
}

export function LocalizedInputs({ id, label, hint, value, max, onChange, placeholder, children }: LocalizedInputsProps) {
  const { languages, canEdit } = useBrandingPage();

  return (
    <fieldset className="space-y-2">
      <legend className="type-label font-semibold text-fg">{label}</legend>
      <p className="type-caption text-fg-muted">{hint}</p>
      {languages.map((code) => {
        const language = SUPPORTED_LANGUAGES.find((entry) => entry.code === code);

        return (
          <div key={code} className="flex items-center gap-2">
            <span className="w-20 shrink-0 truncate type-caption font-semibold text-fg-secondary">{language?.nativeName ?? code}</span>
            <Input
              id={`${id}-${code}`}
              aria-label={`${label} — ${language?.nativeName ?? code}`}
              dir={language?.direction ?? "ltr"}
              lang={code}
              maxLength={max}
              placeholder={placeholder?.(code)}
              value={value[code] ?? ""}
              disabled={!canEdit}
              onChange={(event) => onChange({ ...value, [code]: event.target.value })}
            />
          </div>
        );
      })}
      {children}
    </fieldset>
  );
}
