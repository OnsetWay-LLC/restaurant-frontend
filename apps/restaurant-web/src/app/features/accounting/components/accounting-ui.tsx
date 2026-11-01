import {
  useMemo,
} from "react";

import {
  Boxes,
  HandCoins,
  Lock,
  PencilLine,
  Undo2,
  Wallet,
  FileText,
  ArrowDownToLine,
  ArrowUpFromLine,
  ShoppingCart,
  Flag,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Combobox,
  StatusBadge,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../../lib/money";

import {
  accountLabel,
  ENTRY_STATUS_TONE,
  isAgainstNature,
  PERIOD_STATE_TONE,
} from "../accounting-logic";

import {
  ACCOUNT_TYPES,
  type Account,
  type AccountType,
  type EntryStatus,
  type EntryType,
  type PeriodState,
} from "../accounting.types";

/*
 * draft grey · waiting amber · posted green
 * · reversed red (§7.1 colours).
 */
export function EntryStatusBadge({
  status,
}: {
  status: EntryStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <StatusBadge
      status={ENTRY_STATUS_TONE[status]}
    >
      {t(`entries.status.${status}`)}
    </StatusBadge>
  );
}

const TYPE_ICON: Record<EntryType, typeof Boxes> = {
  manual: PencilLine,
  reversal: Undo2,
  inventory: Boxes,
  payroll: Wallet,
  advance: HandCoins,
  receipt: ArrowDownToLine,
  payment: ArrowUpFromLine,
  purchase: ShoppingCart,
  opening: Flag,
  closing: Lock,
};

export function EntryTypeBadge({
  type,
}: {
  type: EntryType;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  // A type the screen doesn't know yet (a new source of entries): a neutral icon.
  const Icon =
    TYPE_ICON[type] ?? FileText;

  return (
    <Badge>
      <Icon
        aria-hidden="true"
        className="size-3"
      />
      {TYPE_ICON[type] ? t(`entries.type.${type}`) : t("entries.type.other")}
    </Badge>
  );
}

/*
 * open green · closed amber (can reopen) ·
 * locked (final, padlock).
 */
export function PeriodStateBadge({
  state,
}: {
  state: PeriodState;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <StatusBadge
      status={PERIOD_STATE_TONE[state]}
      icon={
        state === "locked" ? (
          <Lock />
        ) : undefined
      }
    >
      {t(`periods.state.${state}`)}
    </StatusBadge>
  );
}

const TYPE_VARIANT = {
  asset: "info",
  liability: "warning",
  equity: "primary",
  revenue: "success",
  expense: "neutral",
  other: "neutral",
} as const satisfies Record<AccountType, string>;

export function AccountTypeBadge({
  type,
}: {
  type: AccountType;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <Badge
      variant={TYPE_VARIANT[type]}
    >
      {t(`accounts.types.${type}`)}
    </Badge>
  );
}

/*
 * "1101 · Cash", searchable by code or
 * name, grouped by type (assets, …).
 */
export function AccountPicker({
  id,
  accounts,
  value,
  onChange,
  onBlur,
  isInvalid,
  placeholder,
  allowEmptyLabel,
  disabled,
  allowInactive = false,
}: {
  id?: string;
  accounts: readonly Account[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  isInvalid?: boolean;
  placeholder?: string;

  /*
   * Adds a first "all / none" option.
   */
  allowEmptyLabel?: string;
  disabled?: boolean;

  /*
   * Reports may open a turned-off account.
   */
  allowInactive?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const options =
    useMemo(
      () => [
        ...(allowEmptyLabel
          ? [
              {
                value: "",
                label: allowEmptyLabel,
              },
            ]
          : []),
        ...[...accounts]
          .sort(
            (a, b) =>
              ACCOUNT_TYPES.indexOf(a.type) -
                ACCOUNT_TYPES.indexOf(b.type) ||
              a.code.localeCompare(b.code),
          )
          .map((account) => ({
            value: account.id,
            label: accountLabel(account),
            keywords: [
              account.code,
              account.name,
            ],
            group: t(
              `accounts.typesPlural.${account.type}`,
            ),
            disabled:
              !allowInactive &&
              !account.isActive,
          })),
      ],
      [accounts, allowEmptyLabel, allowInactive, t],
    );

  return (
    <Combobox
      id={id}
      value={value}
      onValueChange={onChange}
      onBlur={onBlur}
      isInvalid={isInvalid}
      disabled={disabled}
      options={options}
      placeholder={
        placeholder ??
        t("accounts.pick")
      }
      emptyLabel={t("common.noMatches")}
    />
  );
}

/*
 * An amount with the currency's decimals;
 * `nature` = a balance that is red when
 * against its account's nature (Reports §2).
 */
export function Amount({
  value,
  nature = false,
  strong = false,
  muted = false,
}: {
  value: string | null | undefined;
  nature?: boolean;
  strong?: boolean;
  muted?: boolean;
}) {
  const money =
    useMoney();

  const zero =
    !value ||
    Number(value) === 0;

  return (
    <span
      className={`
        tabular-nums
        ${strong ? "font-bold" : "font-medium"}
        ${
          nature &&
          value &&
          isAgainstNature(value)
            ? "text-danger"
            : muted || zero
              ? "text-fg-muted"
              : "text-fg"
        }
      `}
    >
      {money.format(
        value ?? "0",
      )}
    </span>
  );
}
