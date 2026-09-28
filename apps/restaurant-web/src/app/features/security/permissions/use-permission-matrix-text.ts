import {
  useMemo,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  PermissionMatrixColumn,
  PermissionMatrixLabels,
} from "@onsetway/ui";

import {
  MATRIX_COLUMNS,
  matrixLabels,
  type MatrixLabels,
} from "./permission-model";

/*
 * Everything the matrix needs to speak the
 * current language (restaurant/permissions).
 */
export function usePermissionMatrixText(): {
  labels: MatrixLabels;
  ui: PermissionMatrixLabels;
  columns: PermissionMatrixColumn[];
} {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/permissions",
    );

  const language =
    i18n.resolvedLanguage;

  return useMemo(
    () => ({
      labels: matrixLabels(
        (key, options) =>
          t(key, options),
      ),
      ui: {
        resource: t("matrix.resource"),
        extraColumn: t("matrix.extraColumn"),
        allow: t("matrix.allow"),
        deny: t("matrix.deny"),
        none: t("matrix.none"),
        inherited: t("matrix.inherited"),
        selectAll: t("matrix.selectAll"),
        count: (on, total) =>
          t("matrix.count", {
            on,
            total,
          }),
      },
      columns: MATRIX_COLUMNS.map(
        (column) => ({
          key: column,
          label: t(`actions.${column}`),
        }),
      ),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language],
  );
}
