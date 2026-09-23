import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Pencil,
  Trash2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
} from "../badge";

import {
  IconButton,
} from "../icon-button";

import {
  Tooltip,
} from "../tooltip";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./Table";

const meta = {
  title:
    "UI Primitives/Table",

  component:
    Table,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<typeof Table>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {
  render: () => (
    <div
      className="
        w-[700px]
        overflow-hidden
        rounded-card
        border
        border-border
        bg-surface
      "
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              Name
            </TableHead>

            <TableHead>
              Role
            </TableHead>

            <TableHead>
              Status
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          <TableRow>
            <TableCell>
              Alex Morgan
            </TableCell>

            <TableCell>
              Cashier
            </TableCell>

            <TableCell>
              <Badge variant="success">
                Active
              </Badge>
            </TableCell>
          </TableRow>

          <TableRow>
            <TableCell>
              Sara Ali
            </TableCell>

            <TableCell>
              Manager
            </TableCell>

            <TableCell>
              <Badge variant="warning">
                Pending
              </Badge>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
};

function TranslatedTable() {
  const { t } =
    useTranslation("common");

  return (
    <div
      className="
        w-[800px]
        overflow-hidden
        rounded-card
        border
        border-border
        bg-surface
      "
    >
      <Table>
        <TableCaption>
          Onsetway UI Table
        </TableCaption>

        <TableHeader>
          <TableRow>
            <TableHead>
              {t("ui.name")}
            </TableHead>

            <TableHead>
              {t("ui.role")}
            </TableHead>

            <TableHead>
              {t("ui.status")}
            </TableHead>

            <TableHead>
              {t("ui.actions")}
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          <TableRow>
            <TableCell>
              Alex Morgan
            </TableCell>

            <TableCell>
              {t("ui.cashier")}
            </TableCell>

            <TableCell>
              <Badge variant="success">
                {t("ui.active")}
              </Badge>
            </TableCell>

            <TableCell>
              <div
                className="
                  flex
                  items-center
                  gap-2
                "
              >
                <Tooltip
                  content={
                    t("ui.edit")
                  }
                >
                  <IconButton
                    icon={
                      <Pencil className="size-4" />
                    }
                    aria-label={
                      t("ui.edit")
                    }
                  />
                </Tooltip>

                <Tooltip
                  content={
                    t("ui.delete")
                  }
                >
                  <IconButton
                    variant="destructive"
                    icon={
                      <Trash2 className="size-4" />
                    }
                    aria-label={
                      t("ui.delete")
                    }
                  />
                </Tooltip>
              </div>
            </TableCell>
          </TableRow>

          <TableRow>
            <TableCell>
              Sara Ali
            </TableCell>

            <TableCell>
              {t("ui.manager")}
            </TableCell>

            <TableCell>
              <Badge variant="warning">
                {t("ui.pending")}
              </Badge>
            </TableCell>

            <TableCell>
              <span
                className="
                  text-fg-muted
                "
              >
                —
              </span>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedTable />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedTable />
  ),
};