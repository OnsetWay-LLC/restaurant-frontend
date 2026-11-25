import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "../button";

import {
  Input,
} from "../input";

import {
  FormField,
} from "../../composites/form-field";

import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetTrigger,
} from "./Sheet";

const meta = {
  title: "UI Primitives/Sheet",
  component: Sheet,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Sheet>;

export default meta;

type Story = StoryObj<typeof meta>;

function BranchForm({
  guarded = false,
  long = false,
  size,
}: {
  guarded?: boolean;
  long?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useTranslation("common");

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setName("");
        }
      }}
    >
      <SheetTrigger asChild>
        <Button>Add branch</Button>
      </SheetTrigger>

      <SheetContent
        size={size}
        title="Add branch"
        description="The branch appears in the branch selector right after saving."
        closeLabel={t("overlay.close")}
        dirtyGuard={
          guarded
            ? {
                isDirty: name.trim() !== "",
                title: t("overlay.unsavedTitle"),
                description: t("overlay.unsavedDescription"),
                discardLabel: t("overlay.discard"),
                keepEditingLabel: t("overlay.keepEditing"),
              }
            : undefined
        }
      >
        <SheetBody className="space-y-5">
          <FormField id="branch-name" label="Name" required>
            <Input
              id="branch-name"
              value={name}
              placeholder="Abdoun"
              onChange={(event) => setName(event.target.value)}
            />
          </FormField>

          <FormField id="branch-code" label="Code" description="Letters and numbers, e.g. AB01.">
            <Input id="branch-code" placeholder="AB01" />
          </FormField>

          {long &&
            Array.from({ length: 12 }, (_, index) => (
              <FormField key={index} id={`extra-${index}`} label={`Extra field ${index + 1}`}>
                <Input id={`extra-${index}`} />
              </FormField>
            ))}
        </SheetBody>

        <SheetFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("overlay.cancel")}
          </Button>

          <Button onClick={() => setOpen(false)}>{t("overlay.save")}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/*
 * Basic form panel.
 */
export const Default: Story = {
  args: { children: null },
  render: () => <BranchForm />,
};

/*
 * Type a name, then press Esc / click
 * outside / X → "Discard your changes?".
 */
export const UnsavedChangesGuard: Story = {
  args: { children: null },
  render: () => <BranchForm guarded />,
};

/*
 * Long content: only the body scrolls, the
 * header and footer stay.
 */
export const LongForm: Story = {
  args: { children: null },
  render: () => <BranchForm long />,
};

export const Large: Story = {
  args: { children: null },
  render: () => <BranchForm size="lg" />,
};

/*
 * RTL: opens from the left, footer mirrored.
 */
export const RTLArabic: Story = {
  args: { children: null },
  globals: { locale: "ar" },
  render: () => <BranchForm guarded />,
};

/*
 * Phone: full screen.
 */
export const Mobile: Story = {
  args: { children: null },
  globals: { viewport: { value: "mobile1" } },
  render: () => <BranchForm guarded />,
};

/*
 * A sheet opened from inside another one with
 * unsaved changes (a recipe → «New stock
 * item»): typing in the inner sheet must not
 * ask to discard the outer one.
 */
function NestedSheets() {
  const [outer, setOuter] = useState(true);
  const [inner, setInner] = useState(false);

  return (
    <Sheet open={outer} onOpenChange={setOuter}>
      <SheetContent
        title="Recipe"
        closeLabel="Close"
        dirtyGuard={{ isDirty: true, title: "Discard changes?", description: "Unsaved.", discardLabel: "Discard", keepEditingLabel: "Keep editing" }}
      >
        <SheetBody>
          <Button onClick={() => setInner(true)}>New stock item</Button>
          <Sheet open={inner} onOpenChange={setInner}>
            <SheetContent title="New item" closeLabel="Close">
              <SheetBody>
                <Input aria-label="Item name" id="nested-item-name" />
              </SheetBody>
            </SheetContent>
          </Sheet>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export const Nested: Story = {
  render: () => <NestedSheets />,
};
