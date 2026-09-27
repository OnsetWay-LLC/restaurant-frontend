import {
  useMemo,
  useState,
} from "react";

import {
  Building2,
  KeyRound,
  MapPin,
  Plus,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  z,
} from "zod";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Avatar,
  Badge,
  Button,
  DataTable,
  DescriptionItem,
  DescriptionList,
  FormField,
  Input,
  SegmentedControl,
  StatusBadge,
  toast,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../lib/use-list-url-state";

import {
  useServerForm,
} from "../lib/use-server-form";

import {
  DetailPageTemplate,
} from "../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../templates/FormSheet";

import {
  ListPageTemplate,
} from "../templates/ListPageTemplate";

/*
 * ==========================================
 * DEV-ONLY KIT PREVIEW
 * ==========================================
 *
 * /__preview/kit
 *
 * The page templates with sample data (no
 * Backend), so UX/QA can try them inside the
 * real shell:
 *
 * - list: search / status filter / pages in
 *   the URL, empty + no-results states
 * - form sheet: validation, a simulated
 *   Backend error under the right field
 *   (code "AB01"), plan-limit alert
 *   (code "LIMIT"), unsaved-changes guard
 * - detail: header + tabs in the URL
 *
 * Not registered in production builds.
 */
interface SampleUser {
  id: string;
  name: string;
  email: string;
  status: "active" | "suspended" | "terminated";
  roles: string[];
}

const SAMPLE_USERS: SampleUser[] = Array.from(
  { length: 27 },
  (_, index) => ({
    id: `u${index + 1}`,
    name: ["Ahmad Saleh", "Sara Nabil", "Omar Haddad", "Lina Awad", "Yousef Ali", "Rana Kareem"][index % 6] + ` ${index + 1}`,
    email: `user${index + 1}@example.com`,
    status: (["active", "active", "suspended", "active", "terminated"] as const)[index % 5],
    roles: [["CASHIER"], ["BRANCH_MANAGER", "CASHIER"], ["WAITER"], ["OWNER"]][index % 4],
  }),
);

const PAGE_SIZE = 10;

const STATUS_TONE = {
  active: "active",
  suspended: "warning",
  terminated: "inactive",
} as const;

type Section = "list" | "empty" | "detail";

export function KitPreviewPage() {
  const [section, setSection] = useState<Section>("list");

  return (
    <div className="space-y-6">
      <div className="max-w-md">
        <SegmentedControl
          aria-label="Preview"
          dir={i18n.dir()}
          size="sm"
          value={section}
          onValueChange={(value) => setSection(value as Section)}
          options={[
            { value: "list", label: "List + form" },
            { value: "empty", label: "Empty state" },
            { value: "detail", label: "Detail + tabs" },
          ]}
        />
      </div>

      {section === "list" && <ListDemo />}
      {section === "empty" && <EmptyDemo />}
      {section === "detail" && <DetailDemo />}
    </div>
  );
}

function ListDemo() {
  const list = useListUrlState(["status"]);

  const [formOpen, setFormOpen] = useState(false);

  const status = list.filters.status ?? "all";

  const filtered = useMemo(
    () =>
      SAMPLE_USERS.filter(
        (user) =>
          (status === "all" || user.status === status) &&
          (list.search === "" ||
            `${user.name} ${user.email}`.toLowerCase().includes(list.search.toLowerCase())),
      ),
    [status, list.search],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const rows = filtered.slice((list.page - 1) * PAGE_SIZE, list.page * PAGE_SIZE);

  const columns = useMemo<DataTableColumnDef<SampleUser>[]>(
    () => [
      {
        accessorKey: "name",
        header: "User",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <Avatar name={row.original.name} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-medium text-fg">{row.original.name}</p>
              <p dir="ltr" className="truncate type-caption text-fg-muted">
                {row.original.email}
              </p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "roles",
        header: "Roles",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1.5">
            {row.original.roles.map((role) => (
              <Badge key={role} variant="neutral">
                {role}
              </Badge>
            ))}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusBadge status={STATUS_TONE[row.original.status]}>
            {row.original.status}
          </StatusBadge>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <ListPageTemplate
        title="Users (sample)"
        description="Search, filter and pages live in the URL — refresh keeps them."
        total={filtered.length}
        primaryAction={
          <Button onClick={() => setFormOpen(true)}>
            <Plus aria-hidden="true" className="size-4" />
            Add branch (form demo)
          </Button>
        }
        search={{
          value: list.search,
          onChange: list.setSearch,
        }}
        filters={
          <div className="w-full md:w-[26rem]">
            <SegmentedControl
              aria-label="Status"
              dir={i18n.dir()}
              size="sm"
              value={status}
              onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
              options={[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "suspended", label: "Suspended" },
                { value: "terminated", label: "Terminated" },
              ]}
            />
          </div>
        }
        status="ready"
        isFiltered={list.search !== "" || status !== "all"}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ title: "No users yet" }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <DataTable data={rows} columns={columns} />
      </ListPageTemplate>

      <BranchFormDemo open={formOpen} onOpenChange={setFormOpen} />
    </>
  );
}

const branchSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  code: z
    .string()
    .trim()
    .min(1, "Code is required")
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, "Letters, numbers and - only"),
  scope: z.enum(["tenant", "branch"]),
});

type BranchValues = z.infer<typeof branchSchema>;

/*
 * Simulated Backend: "AB01" → 409 code taken,
 * "LIMIT" → 403 plan limit.
 */
function fakeSave(values: BranchValues): Promise<void> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      const code = values.code.toUpperCase();

      if (code === "AB01") {
        reject({ isAxiosError: true, response: { status: 409, data: { code: "BRANCH_CODE_ALREADY_EXISTS" } } });
      } else if (code === "LIMIT") {
        reject({ isAxiosError: true, response: { status: 403, data: { code: "ENTITLEMENT_EXCEEDED", limit: 5 } } });
      } else {
        resolve();
      }
    }, 700);
  });
}

function BranchFormDemo({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { form, alert, clearAlert, submit } = useServerForm<BranchValues>({
    schema: branchSchema,
    defaultValues: { name: "", code: "", scope: "tenant" },
    fieldCodes: { BRANCH_CODE_ALREADY_EXISTS: "code" },
  });

  const { errors, isSubmitting, isDirty } = form.formState;

  function close(next: boolean) {
    onOpenChange(next);

    if (!next) {
      form.reset();
      clearAlert();
    }
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={close}
      title="Add branch"
      description='Try code "AB01" (already used) or "LIMIT" (plan limit).'
      submitLabel="Save branch"
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (values) => {
        await fakeSave(values);
        toast.success("Branch added", { description: values.name });
        close(false);
      })}
    >
      <FormField id="demo-name" label="Name" required error={errors.name?.message}>
        <Input id="demo-name" placeholder="Abdoun" {...form.register("name")} />
      </FormField>

      <FormField
        id="demo-code"
        label="Code"
        required
        description="Saved in capital letters."
        error={errors.code?.message}
      >
        <Input id="demo-code" dir="ltr" placeholder="AB01" {...form.register("code")} />
      </FormField>

      <div className="space-y-2">
        <p className="type-label font-medium text-fg">Scope</p>
        <Controller
          control={form.control}
          name="scope"
          render={({ field }) => (
            <SegmentedControl
              aria-label="Scope"
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={[
                { value: "tenant", label: "Whole restaurant", icon: <Building2 />, description: "Every branch" },
                { value: "branch", label: "Specific branches", icon: <MapPin />, description: "Pick one or more" },
              ]}
            />
          )}
        />
      </div>
    </FormSheet>
  );
}

function EmptyDemo() {
  return (
    <ListPageTemplate
      title="Branches (sample)"
      status="ready"
      isEmpty
      empty={{
        icon: <MapPin aria-hidden="true" className="size-6" />,
        title: "No branches yet",
        description: "Add your first branch to start taking orders there.",
        action: (
          <Button>
            <Plus aria-hidden="true" className="size-4" />
            Add branch
          </Button>
        ),
      }}
    >
      {null}
    </ListPageTemplate>
  );
}

function DetailDemo() {
  const [loading, setLoading] = useState(false);

  return (
    <div className="space-y-4">
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setLoading(true);
          window.setTimeout(() => setLoading(false), 1500);
        }}
      >
        Show loading state (1.5s)
      </Button>

      <DetailPageTemplate
        status={loading ? "loading" : "ready"}
        back={{ to: "/__preview/kit", label: "Users" }}
        tabsLabel="User sections"
        header={{
          title: "Sara Nabil",
          avatarName: "Sara Nabil",
          subtitle: "@sara · sara@example.com",
          status: <StatusBadge status="warning">Suspended</StatusBadge>,
          badges: (
            <>
              <Badge variant="danger">Locked until 10:45</Badge>
              <Badge variant="warning">
                <KeyRound aria-hidden="true" className="size-3.5" /> Must change password
              </Badge>
            </>
          ),
          actions: (
            <Button variant="outline" onClick={() => toast.info("Add role opens in step C")}>
              <ShieldCheck aria-hidden="true" className="size-4" /> Add role
            </Button>
          ),
        }}
        tabs={[
          {
            value: "general",
            label: "General information",
            icon: <UserRound />,
            content: (
              <DescriptionList title="Contact">
                <DescriptionItem
                  label="Email"
                  value="sara@example.com"
                  dir="ltr"
                  copyValue="sara@example.com"
                  copyLabel="Copy"
                  copiedLabel="Copied"
                />
                <DescriptionItem label="Phone" value={null} />
                <DescriptionItem label="Default branch" value="Abdoun (AB01)" />
                <DescriptionItem label="Last sign-in" value="2 hours ago" />
              </DescriptionList>
            ),
          },
          {
            value: "roles",
            label: "Assigned roles",
            icon: <Users />,
            count: 2,
            content: (
              <div className="rounded-card border border-border bg-surface p-6 type-body text-fg-secondary">
                Role cards come in step C.
              </div>
            ),
          },
          {
            value: "permissions",
            label: "Effective permissions",
            icon: <KeyRound />,
            content: (
              <div className="rounded-card border border-border bg-surface p-6 type-body text-fg-secondary">
                Loaded only when this tab opens.
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
