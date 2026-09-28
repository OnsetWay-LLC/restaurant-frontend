import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Building2,
  ChefHat,
  Package,
  Store,
  UtensilsCrossed,
} from "lucide-react";

import {
  AppAccessCard,
} from "./AppAccessCard";

import {
  PermissionMatrix,
  type PermissionMatrixGroup,
  type PermissionMatrixLabels,
  type PermissionMatrixState,
} from "./PermissionMatrix";

import {
  UnsavedChangesBar,
} from "./UnsavedChangesBar";

const LABELS_EN: PermissionMatrixLabels = {
  resource: "Area",
  extraColumn: "Other actions",
  allow: "Allowed",
  deny: "Denied",
  none: "Not given",
  inherited: "Inherited",
  selectAll: "Select all in this section",
  count: (on, total) => `${on} of ${total}`,
};

const LABELS_AR: PermissionMatrixLabels = {
  resource: "العنصر",
  extraColumn: "إجراءات أخرى",
  allow: "مسموح",
  deny: "ممنوع",
  none: "غير ممنوح",
  inherited: "موروث",
  selectAll: "اختيار الكل في هذا القسم",
  count: (on, total) => `${on} من ${total}`,
};

const COLUMNS_EN = [
  { key: "view", label: "View" },
  { key: "create", label: "Add" },
  { key: "update", label: "Edit" },
];

const COLUMNS_AR = [
  { key: "view", label: "عرض" },
  { key: "create", label: "إضافة" },
  { key: "update", label: "تعديل" },
];

type Values = Record<string, PermissionMatrixState>;

function buildGroups(
  values: Values,
  ar = false,
): PermissionMatrixGroup[] {
  const cell = (id: string, label: string, inherited?: "allow") => ({
    id,
    label,
    state: values[id] ?? "none",
    inherited: inherited ?? null,
    hint: id,
  });

  return [
    {
      key: "ORG",
      label: ar ? "المؤسسة" : "Organization",
      icon: <Building2 />,
      rows: [
        {
          key: "org.restaurant",
          label: ar ? "ملف المطعم" : "Restaurant profile",
          cells: {
            view: cell("org.restaurant.view", ar ? "عرض" : "View"),
            update: cell("org.restaurant.update", ar ? "تعديل" : "Edit"),
          },
          extra: [],
        },
        {
          key: "org.branch",
          label: ar ? "الفروع" : "Branches",
          cells: {
            view: cell("org.branch.view", ar ? "عرض" : "View", "allow"),
            create: cell("org.branch.create", ar ? "إضافة" : "Add"),
            update: cell("org.branch.update", ar ? "تعديل" : "Edit"),
          },
          extra: [],
        },
      ],
    },
    {
      key: "INV",
      label: ar ? "المخزون" : "Inventory",
      icon: <Package />,
      rows: [
        {
          key: "inv.warehouse",
          label: ar ? "المستودعات" : "Warehouses",
          description: ar ? "رئيسية وفرعية" : "Main and branch stores",
          cells: {
            view: cell("inv.warehouse.view", ar ? "عرض" : "View"),
            create: cell("inv.warehouse.create", ar ? "إضافة" : "Add"),
            update: cell("inv.warehouse.update", ar ? "تعديل" : "Edit"),
          },
          extra: [cell("inv.warehouse.freeze", ar ? "تجميد" : "Freeze")],
        },
        {
          key: "inv.movement",
          label: ar ? "حركات المخزون" : "Stock movements",
          cells: {
            view: cell("inv.movement.view", ar ? "عرض" : "View"),
            create: cell("inv.movement.create", ar ? "إضافة" : "Add"),
          },
          extra: [],
        },
      ],
    },
  ];
}

const meta = {
  title: "Composites/PermissionMatrix",
  component: PermissionMatrix,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    columns: COLUMNS_EN,
    groups: [],
    labels: LABELS_EN,
  },
} satisfies Meta<typeof PermissionMatrix>;

export default meta;

type Story = StoryObj<typeof meta>;

const START: Values = {
  "org.restaurant.view": "allow",
  "org.branch.create": "allow",
  "org.branch.update": "deny",
  "inv.movement.view": "allow",
  "inv.warehouse.freeze": "allow",
};

export const ReadOnly: Story = {
  render: () => (
    <PermissionMatrix
      columns={COLUMNS_EN}
      labels={LABELS_EN}
      groups={buildGroups(START)}
    />
  ),
};

function EditorDemo({
  ar = false,
}: {
  ar?: boolean;
}) {
  const [values, setValues] = useState<Values>(START);
  const [advanced, setAdvanced] = useState(false);

  const dirty =
    JSON.stringify(values) !== JSON.stringify(START);

  return (
    <div
      dir={ar ? "rtl" : "ltr"}
      className="space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <AppAccessCard
          icon={<Store />}
          title={ar ? "تطبيق المطعم" : "Restaurant"}
          description={ar ? "الإدارة والإعدادات" : "Back office"}
          state="allow"
          statusLabel={ar ? "يستطيع الدخول" : "Can open"}
          onToggle={() => {}}
        />
        <AppAccessCard
          icon={<UtensilsCrossed />}
          title={ar ? "نقطة البيع" : "Point of sale"}
          state="inherited"
          statusLabel={ar ? "موروث من الدور الأب" : "From the parent role"}
          onToggle={() => {}}
        />
        <AppAccessCard
          icon={<ChefHat />}
          title={ar ? "شاشة المطبخ" : "Kitchen display"}
          state="none"
          statusLabel={ar ? "لا يوجد وصول" : "No access"}
          onToggle={() => {}}
        />
      </div>

      <label className="flex items-center gap-2 type-body-sm">
        <input
          type="checkbox"
          checked={advanced}
          onChange={(event) => setAdvanced(event.target.checked)}
        />
        {ar ? "وضع متقدم (المنع)" : "Advanced (deny)"}
      </label>

      <PermissionMatrix
        mode="edit"
        allowDeny={advanced}
        columns={ar ? COLUMNS_AR : COLUMNS_EN}
        labels={ar ? LABELS_AR : LABELS_EN}
        groups={buildGroups(values, ar)}
        onChange={(ids, state) =>
          setValues((current) => {
            const next = { ...current };
            ids.forEach((id) => {
              if (state === "none") {
                delete next[id];
              } else {
                next[id] = state;
              }
            });
            return next;
          })
        }
      />

      {dirty && (
        <UnsavedChangesBar
          message={ar ? "لديك تغييرات غير محفوظة" : "You have unsaved changes"}
          discardLabel={ar ? "تراجع" : "Discard"}
          saveLabel={ar ? "حفظ" : "Save"}
          onDiscard={() => setValues(START)}
          onSave={() => {}}
        />
      )}
    </div>
  );
}

export const Editor: Story = {
  render: () => <EditorDemo />,
};

export const EditorArabic: Story = {
  render: () => <EditorDemo ar />,
};
