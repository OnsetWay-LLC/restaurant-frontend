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
  ItemForm,
} from "./ItemForm";

import {
  emptyItem,
} from "./items";

/*
 * ==========================================
 * ADD MENU ITEM — /menu/items/new
 * ==========================================
 *
 * Once saved, the item's own page opens: prices
 * per channel and branch, tax and 86 live there.
 */
export function NewItemPage() {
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
    useState(emptyItem);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("items.addTitle")}
        description={t("items.addDescription")}
        actions={
          <Button
            variant="ghost"
            onClick={() => navigate("/menu/items")}
          >
            <ArrowRight
              aria-hidden="true"
              className="size-4 ltr:rotate-180"
            />
            {t("items.back")}
          </Button>
        }
      />
      <ItemForm
        initial={initial}
        onSaved={(id) => navigate(`/menu/items/${id}`)}
      />
    </section>
  );
}
