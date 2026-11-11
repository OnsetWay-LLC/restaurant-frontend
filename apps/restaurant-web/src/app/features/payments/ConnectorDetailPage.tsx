import {
  useState,
} from "react";

import {
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Pencil,
  Plus,
  Power,
  ScrollText,
  Trash2,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  IconButton,
  InfoBanner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  buttonVariants,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  ConnectorCallPanel,
} from "./ConnectorCallPanel";

import {
  ConnectorSheet,
  CredentialsSheet,
  EndpointSheet,
  TestEndpointSheet,
} from "./ConnectorSheets";

import {
  CNX,
  useConnector,
  useDeleteConnector,
  useDeleteEndpoint,
  useToggleConnector,
} from "./payments-api";

import {
  connectorEnabled,
  credentialFieldsFor,
} from "./payments.logic";

import type {
  ConnectorEndpoint,
} from "./payments-types";

import {
  Card,
  Fact,
  JsonBlock,
  ToneBadge,
} from "./payments-ui";

/*
 * ==========================================
 * API CONNECTOR — /payments/connectors/:id (N1_PAY §7)
 * ==========================================
 */
export function ConnectorDetailPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const canManage = useCan(CNX.manage);
  const canCall = useCan(CNX.call);
  const canLogs = useCan(CNX.logView);
  const query = useConnector(id);
  const toggle = useToggleConnector();
  const remove = useDeleteConnector();
  const removeEndpoint = useDeleteEndpoint();
  const [editing, setEditing] = useState(false);
  const [credentials, setCredentials] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [endpoint, setEndpoint] = useState<ConnectorEndpoint | "new" | null>(null);
  const [testing, setTesting] = useState<ConnectorEndpoint | null>(null);
  const [dropping, setDropping] = useState<ConnectorEndpoint | null>(null);
  const connector = query.data;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const enabled = connector ? connectorEnabled(connector) : false;
  const required = connector ? (connector.credential_fields_required?.length ? connector.credential_fields_required : credentialFieldsFor(connector.auth_type)) : [];
  const setFields = connector?.credential_fields_set ?? [];
  const missing = required.filter((field) => !setFields.includes(field));
  const endpoints = connector?.endpoints ?? [];

  const runToggle = async () => {
    if (!connector) return;

    try {
      await toggle.mutateAsync({ id: connector.id, enable: !enabled });
      toast.success(t(enabled ? "connectors.disabledToast" : "connectors.enabledToast"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/payments/connectors", label: t("connectors.back") }}
        tabsLabel={t("connectors.title")}
        header={{
          title: connector ? <bdi>{connector.name}</bdi> : "",
          subtitle: connector ? <bdi dir="ltr">{connector.base_url}</bdi> : undefined,
          status: connector ? <ToneBadge tone={enabled ? "success" : "neutral"}>{t(enabled ? "common.enabled" : "common.disabled")}</ToneBadge> : undefined,
          actions: connector ? (
            <div className="flex flex-wrap gap-2">
              {canLogs && (
                <Link to={`/payments/connector-logs?connector=${connector.id}`} className={buttonVariants({ variant: "outline" })}>
                  <ScrollText aria-hidden="true" className="size-4" />
                  {t("connectors.openLogs")}
                </Link>
              )}
              {canManage && (
                <>
                  <Button variant="outline" onClick={() => setEditing(true)}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("common.edit")}
                  </Button>
                  <Button variant={enabled ? "outline" : "primary"} disabled={toggle.isPending || (!enabled && missing.length > 0)} onClick={() => void runToggle()}>
                    {enabled ? <Power aria-hidden="true" className="size-4" /> : <CheckCircle2 aria-hidden="true" className="size-4" />}
                    {t(enabled ? "connectors.disable" : "connectors.enable")}
                  </Button>
                  <Button variant="destructive-outline" onClick={() => setDeleting(true)}>
                    <Trash2 aria-hidden="true" className="size-4" />
                    {t("common.delete")}
                  </Button>
                </>
              )}
            </div>
          ) : undefined,
        }}
        notices={connector && !enabled && missing.length > 0 ? <InfoBanner tone="warning" title={t("connectors.needsCredentials")} description={t("connectors.needsCredentialsHint")} /> : undefined}
        tabs={[
          {
            value: "endpoints",
            label: t("endpoints.title"),
            count: endpoints.length,
            content: connector && (
              <Card
                title={t("endpoints.title")}
                description={t("endpoints.description")}
                aside={
                  canManage ? (
                    <Button size="sm" onClick={() => setEndpoint("new")}>
                      <Plus aria-hidden="true" className="size-4" />
                      {t("endpoints.add")}
                    </Button>
                  ) : undefined
                }
              >
                {endpoints.length === 0 ? (
                  <p className="type-body-sm text-fg-secondary">{t("endpoints.empty")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("endpoints.name")}</TableHead>
                          <TableHead>{t("endpoints.request")}</TableHead>
                          <TableHead>{t("common.status")}</TableHead>
                          {(canManage || canCall) && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {endpoints.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="font-semibold">
                              <bdi>{row.name}</bdi>
                              {row.idempotent && <p className="type-caption text-fg-secondary">{t("endpoints.idempotentShort")}</p>}
                            </TableCell>
                            <TableCell><bdi dir="ltr" className="break-all font-mono type-caption">{`${row.method?.toUpperCase() ?? ""} ${row.path}`}</bdi></TableCell>
                            <TableCell><ToneBadge tone={row.is_active === false ? "neutral" : "success"}>{t(row.is_active === false ? "common.inactive" : "common.active")}</ToneBadge></TableCell>
                            {(canManage || canCall) && (
                              <TableCell>
                                <div className="flex gap-1">
                                  <IconButton variant="ghost" aria-label={t("endpoints.test")} icon={<FlaskConical />} onClick={() => setTesting(row)} />
                                  {canManage && <IconButton variant="ghost" aria-label={t("endpoints.edit")} icon={<Pencil />} onClick={() => setEndpoint(row)} />}
                                  {canManage && <IconButton variant="ghost" aria-label={t("common.delete")} icon={<Trash2 />} onClick={() => setDropping(row)} />}
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Card>
            ),
          },
          ...(canCall && connector
            ? [
                {
                  value: "call",
                  label: t("connectorCall.tab"),
                  content: <ConnectorCallPanel connector={connector} enabled={enabled} />,
                },
              ]
            : []),
          {
            value: "credentials",
            label: t("connectors.credentials"),
            content: connector && (
              <Card
                title={t("connectors.credentials")}
                description={t("connectors.credentialsHint")}
                aside={
                  canManage && required.length > 0 ? (
                    <Button size="sm" variant="outline" onClick={() => setCredentials(true)}>
                      <KeyRound aria-hidden="true" className="size-4" />
                      {t(setFields.length ? "connectors.replaceCredentials" : "connectors.setCredentials")}
                    </Button>
                  ) : undefined
                }
              >
                {required.length === 0 ? (
                  <p className="type-body-sm text-fg-secondary">{t("connectors.noCredentialsNeeded")}</p>
                ) : (
                  <ul className="space-y-2">
                    {required.map((field) => (
                      <li key={field} className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-2">
                        <span className="type-body-sm text-fg">{t(`connectors.credentialFields.${field}`, { defaultValue: t("connectors.credentialFields.other") })}</span>
                        <ToneBadge tone={setFields.includes(field) ? "success" : "warning"}>{t(setFields.includes(field) ? "connectors.fieldSet" : "connectors.fieldMissing")}</ToneBadge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
          {
            value: "settings",
            label: t("connectors.settings"),
            content: connector && (
              <Card title={t("connectors.settings")}>
                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Fact label={t("connectors.authType")} value={t(`connectors.auth.${connector.auth_type}`, { defaultValue: "—" })} />
                  <Fact label={t("connectors.timeout")} value={connector.timeout_ms != null ? t("connectors.msValue", { value: connector.timeout_ms.toLocaleString(language) }) : "—"} />
                  <Fact label={t("connectors.retryMax")} value={connector.retry_max != null ? connector.retry_max.toLocaleString(language) : "—"} />
                  <Fact label={t("connectors.backoff")} value={connector.retry_backoff_ms != null ? t("connectors.msValue", { value: connector.retry_backoff_ms.toLocaleString(language) }) : "—"} />
                  {connector.created_at && <Fact label={t("common.createdAt")} value={formatDateTime(connector.created_at, language)} />}
                  {connector.description && <Fact label={t("connectors.descriptionField")} value={<bdi>{connector.description}</bdi>} />}
                </dl>
                {connector.default_headers && Object.keys(connector.default_headers).length > 0 && (
                  <div className="space-y-1">
                    <p className="type-caption font-semibold text-fg-secondary">{t("connectors.defaultHeaders")}</p>
                    <JsonBlock value={connector.default_headers} />
                  </div>
                )}
              </Card>
            ),
          },
        ]}
      />
      {editing && connector && <ConnectorSheet connector={connector} onClose={() => setEditing(false)} />}
      {credentials && connector && <CredentialsSheet connector={connector} fields={required} onClose={() => setCredentials(false)} />}
      {endpoint && connector && <EndpointSheet connectorId={connector.id} endpoint={endpoint === "new" ? null : endpoint} onClose={() => setEndpoint(null)} />}
      {testing && connector && <TestEndpointSheet connectorId={connector.id} endpoint={testing} onClose={() => setTesting(null)} />}
      {deleting && connector && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(false)}
          title={t("connectors.deleteTitle")}
          description={t("connectors.deleteHint", { name: connector.name })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.deleting")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(connector.id);
            toast.success(t("connectors.deleted"));
            navigate("/payments/connectors");
          }}
          onConfirmError={showError}
        />
      )}
      {dropping && connector && (
        <ConfirmDialog
          open
          onOpenChange={() => setDropping(null)}
          title={t("endpoints.deleteTitle")}
          description={t("endpoints.deleteHint", { name: dropping.name })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.deleting")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await removeEndpoint.mutateAsync({ connectorId: connector.id, id: dropping.id });
            toast.success(t("endpoints.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
