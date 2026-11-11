import {
  useState,
} from "react";

import {
  ArrowRight,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  PageHeader,
} from "@onsetway/ui";

import {
  ComboForm,
} from "./ComboForm";

import {
  emptyCombo,
} from "./combos";

/*
 * ==========================================
 * ADD COMBO — /menu/combos/new
 * ==========================================
 *
 * Saved as a draft first; its own page opens
 * next (prices per channel and branch, tax).
 */
export function NewComboPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const navigate =
    useNavigate();

  const [
    initial,
  ] =
    useState(emptyCombo);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("combos.addTitle")}
        description={t("combos.addDescription")}
        actions={
          <Button
            variant="ghost"
            onClick={() => navigate("/menu/combos")}
          >
            <ArrowRight
              aria-hidden="true"
              className="size-4 ltr:rotate-180"
            />
            {t("combos.back")}
          </Button>
        }
      />
      <ComboForm
        initial={initial}
        onSaved={(id) => navigate(`/menu/combos/${id}`)}
      />
    </section>
  );
}
