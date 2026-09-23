import {
  useMemo,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Pencil,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
} from "../../components/icon-button";

import {
  Tooltip,
} from "../../components/tooltip";

import {
  EmptyState,
} from "../empty-state";

import {
  StatusBadge,
} from "../status-badge";

import {
  DataTable,
  type DataTableColumnDef,
} from "./DataTable";

interface UserRow {
  name: string;

  role:
    | "cashier"
    | "manager";

  status:
    | "active"
    | "pending";
}

/*
 * Stable data reference.
 *
 * ما نحط array جديدة داخل render بكل مرة.
 */
const users:
  UserRow[] = [
    {
      name:
        "Alex Morgan",

      role:
        "cashier",

      status:
        "active",
    },

    {
      name:
        "Sara Ali",

      role:
        "manager",

      status:
        "pending",
    },

    {
      name:
        "John Smith",

      role:
        "cashier",

      status:
        "active",
    },
  ];

const meta = {
  title:
    "Composite Components/DataTable",

  parameters: {
    layout:
      "padded",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta;

export default meta;

type Story =
  StoryObj;

/*
 * Component حقيقية داخل Story
 * لأنها تحتاج useTranslation + useMemo.
 */
function UsersDataTable() {
  const { t } =
    useTranslation("common");

  const columns =
    useMemo<
      DataTableColumnDef<UserRow>[]
    >(
      () => [
        {
          accessorKey:
            "name",

          header:
            t("ui.name"),
        },

        {
          accessorKey:
            "role",

          header:
            t("ui.role"),

          cell: ({
            row,
          }) =>
            t(
              `ui.${row.original.role}`,
            ),
        },

        {
          accessorKey:
            "status",

          header:
            t("ui.status"),

          cell: ({
            row,
          }) => (
            <StatusBadge
              status={
                row.original
                  .status
              }
            >
              {t(
                `ui.${row.original.status}`,
              )}
            </StatusBadge>
          ),
        },

        {
          id:
            "actions",

          /*
           * Actions column ما إلها معنى Sorting.
           */
          enableSorting:
            false,

          header:
            t("ui.actions"),

          cell: () => (
            <Tooltip
              content={
                t("ui.edit")
              }
            >
              <IconButton
                icon={
                  <Pencil
                    className="size-4"
                  />
                }
                aria-label={
                  t("ui.edit")
                }
              />
            </Tooltip>
          ),
        },
      ],

      [t],
    );

  return (
    <DataTable
      data={users}
      columns={columns}
      emptyContent={
        <EmptyState
          title={
            t(
              "composite.noDataTitle",
            )
          }
          description={
            t(
              "composite.noDataDescription",
            )
          }
        />
      }
    />
  );
}

function EmptyUsersDataTable() {
  const { t } =
    useTranslation("common");

  const columns =
    useMemo<
      DataTableColumnDef<UserRow>[]
    >(
      () => [
        {
          accessorKey:
            "name",

          header:
            t("ui.name"),
        },

        {
          accessorKey:
            "role",

          header:
            t("ui.role"),
        },

        {
          accessorKey:
            "status",

          header:
            t("ui.status"),
        },
      ],

      [t],
    );

  return (
    <DataTable
      data={[]}
      columns={columns}
      emptyContent={
        <EmptyState
          title={
            t(
              "composite.noDataTitle",
            )
          }
          description={
            t(
              "composite.noDataDescription",
            )
          }
        />
      }
    />
  );
}

export const Translated: Story = {
  render: () => (
    <UsersDataTable />
  ),
};

export const Empty: Story = {
  render: () => (
    <EmptyUsersDataTable />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <UsersDataTable />
  ),
};