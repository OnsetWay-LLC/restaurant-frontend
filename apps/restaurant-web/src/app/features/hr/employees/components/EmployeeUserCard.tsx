import {
  useMemo,
  useState,
} from "react";

import {
  KeyRound,
  Link2,
  Link2Off,
  RefreshCw,
  UserRoundCheck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  ConfirmDialog,
  FormField,
  InfoBanner,
  type ComboboxOption,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
  type FormAlert,
} from "../../../../lib/server-errors";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  useUsersList,
} from "../../../security/users/users.queries";

import {
  HR,
} from "../../hr-permissions";

import {
  useLinkUser,
} from "../employees.queries";

import type {
  Employee,
} from "../employees.types";

const USER_VIEW = "sec.user.view";

/*
 * ==========================================
 * LOGIN ACCOUNT (employee profile)
 * ==========================================
 *
 * PATCH /hr/employees/:id/user
 * (hr.employee.update, HR & Attendance v1.0 §4)
 *
 * The system user this person signs in with.
 * Needed to punch in and to see their own
 * shifts, leave and payslips ("me" screens).
 * - Linked: name, username, email, status;
 *   Change · Unlink
 * - Not linked: why it matters + "Link a
 *   user" (picker: GET /security/users,
 *   sec.user.view)
 * A user belongs to one employee at most
 * (USER_ALREADY_LINKED); a finished employee
 * can't be linked (EMPLOYEE_TERMINATED).
 */
export function EmployeeUserCard({
  employee,
}: {
  employee: Employee;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const canUpdate =
    useCan(HR.employeeUpdate);

  const canSeeUsers =
    useCan(USER_VIEW);

  const link =
    useLinkUser(
      employee.id,
    );

  const [
    dialog,
    setDialog,
  ] =
    useState<"link" | "unlink" | null>(null);

  const user =
    employee.user;

  const finished =
    employee.status === "terminated";

  return (
    <section className="rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
            <KeyRound
              aria-hidden="true"
              className="size-5"
            />
          </span>
          <div className="min-w-0 space-y-1">
            <h3 className="type-label text-fg">
              {t("employees.user.title")}
            </h3>
            {user ? (
              <>
                <p className="flex items-center gap-1.5 type-body-sm font-semibold text-fg">
                  <UserRoundCheck
                    aria-hidden="true"
                    className="size-4 text-success"
                  />
                  {canSeeUsers ? (
                    <Link
                      to={`/security/users/${user.id}`}
                      className="hover:text-brand-primary"
                    >
                      {user.fullName ?? user.username}
                    </Link>
                  ) : (
                    user.fullName ?? user.username
                  )}
                </p>
                <p
                  dir="ltr"
                  className="text-start type-caption text-fg-secondary"
                >
                  {[
                    user.username,
                    user.email,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {user.status !== "active" && (
                  <p className="type-caption text-warning">
                    {t("employees.user.notActive")}
                  </p>
                )}
              </>
            ) : (
              <p className="type-body-sm text-fg-secondary">
                {t("employees.user.none")}
              </p>
            )}
          </div>
        </div>

        {canUpdate &&
          !finished && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={
                  user
                    ? "outline"
                    : "primary"
                }
                size="sm"
                disabled={!canSeeUsers}
                title={
                  canSeeUsers
                    ? undefined
                    : t("employees.user.noUserAccess")
                }
                onClick={() =>
                  setDialog("link")
                }
              >
                {user ? (
                  <RefreshCw
                    aria-hidden="true"
                    className="size-4"
                  />
                ) : (
                  <Link2
                    aria-hidden="true"
                    className="size-4"
                  />
                )}
                {t(
                  user
                    ? "employees.user.change"
                    : "employees.user.link",
                )}
              </Button>
              {user && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDialog("unlink")
                  }
                >
                  <Link2Off
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("employees.user.unlink")}
                </Button>
              )}
            </div>
          )}
      </div>

      {!user &&
        !finished && (
          <InfoBanner
            tone="info"
            icon={<KeyRound />}
            title={t("employees.user.whyTitle")}
            description={t(
              "employees.user.whyDescription",
            )}
            className="mt-4"
          />
        )}

      {dialog === "link" && (
        <LinkUserSheet
          employee={employee}
          onOpenChange={(open) => {
            if (!open) {
              setDialog(null);
            }
          }}
        />
      )}

      {dialog === "unlink" &&
        user && (
          <ConfirmDialog
            open
            onOpenChange={(open) => {
              if (!open) {
                setDialog(null);
              }
            }}
            title={t("employees.user.unlinkTitle", {
              user: user.fullName ?? user.username,
            })}
            description={t(
              "employees.user.unlinkDescription",
            )}
            cancelLabel={t("employees.user.cancel")}
            confirmLabel={t(
              "employees.user.unlink",
            )}
            confirmVariant="destructive"
            onConfirm={async () => {
              await link.mutateAsync(
                null,
              );

              toast.success(
                t("employees.user.unlinked", {
                  name: employee.fullName,
                }),
              );
            }}
            onConfirmError={(error) => {
              const mapped =
                mapServerError(
                  error,
                );

              toast.error(
                tErrors(
                  mapped.alert?.messageKey ??
                    "server.GENERIC",
                  mapped.alert?.values,
                ),
              );
            }}
          />
        )}
    </section>
  );
}

/*
 * Pick a user (server search, 20 at a time).
 * Users already linked elsewhere are refused
 * by the server (USER_ALREADY_LINKED) — the
 * alert says so and links to that employee.
 */
function LinkUserSheet({
  employee,
  onOpenChange,
}: {
  employee: Employee;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const link =
    useLinkUser(
      employee.id,
    );

  const [
    userId,
    setUserId,
  ] =
    useState("");

  const [
    query,
    setQuery,
  ] =
    useState("");

  const search =
    useDebouncedValue(
      query,
      250,
    );

  const [
    alert,
    setAlert,
  ] =
    useState<FormAlert | null>(null);

  const [
    otherEmployee,
    setOtherEmployee,
  ] =
    useState<string | null>(null);

  const [
    saving,
    setSaving,
  ] =
    useState(false);

  const users =
    useUsersList({
      page: 1,
      limit: 20,
      search: search || undefined,
    });

  const options =
    useMemo<ComboboxOption[]>(
      () =>
        (users.data?.items ?? [])
          .filter(
            (user) =>
              user.id !==
              employee.user?.id,
          )
          .map(
            (user) => ({
              value: user.id,
              label:
                user.fullName ||
                user.username,
              description: [
                user.username,
                user.email,
                user.status !== "active"
                  ? t(`employees.user.statuses.${user.status}`, {
                      defaultValue: user.status,
                    })
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
              keywords: [
                user.username,
                user.email ?? "",
              ],
            }),
          ),
      [users.data, employee.user, t],
    );

  const onSubmit =
    async (event?: { preventDefault?: () => void }) => {
      event?.preventDefault?.();

      if (!userId) {
        return;
      }

      setAlert(null);
      setOtherEmployee(null);
      setSaving(true);

      try {
        const saved =
          await link.mutateAsync(
            userId,
          );

        toast.success(
          t("employees.user.linked", {
            name: saved.fullName,
          }),
        );
        onOpenChange(false);
      } catch (error) {
        const apiError =
          toApiError(error);

        if (apiError.code === "USER_ALREADY_LINKED") {
          const other =
            apiError.data?.employee_id;

          setOtherEmployee(
            typeof other === "string"
              ? other
              : null,
          );
        }

        setAlert(
          mapServerError(error).alert ?? {
            messageKey: "server.GENERIC",
          },
        );
      } finally {
        setSaving(false);
      }
    };

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("employees.user.linkTitle")}
      description={t(
        "employees.user.linkDescription",
        {
          name: employee.fullName,
        },
      )}
      submitLabel={t("employees.user.link")}
      submitDisabled={!userId}
      isSubmitting={saving}
      isDirty={Boolean(userId)}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="employee-user"
        label={t("employees.user.pick")}
        required
        description={t(
          "employees.user.pickHint",
        )}
      >
        <Combobox
          id="employee-user"
          options={options}
          value={userId}
          onValueChange={setUserId}
          onQueryChange={setQuery}
          isLoading={
            users.isFetching ||
            query !== search
          }
          loadingLabel={t(
            "employees.picker.searching",
          )}
          placeholder={t(
            "employees.user.pickPlaceholder",
          )}
          emptyLabel={t(
            "employees.user.noUsers",
          )}
        />
      </FormField>

      {otherEmployee && (
        <Link
          to={`/hr/employees/${otherEmployee}`}
          className="inline-flex type-body-sm font-semibold text-brand-primary hover:underline"
        >
          {t("employees.user.openOther")}
        </Link>
      )}
    </FormSheet>
  );
}
