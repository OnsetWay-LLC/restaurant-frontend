import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  PasswordInput,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useConnectorCredentials,
  useSaveConnector,
  useSaveEndpoint,
  useTestEndpoint,
} from "./payments-api";

import {
  AUTH_TYPES,
  HTTP_METHODS,
  connectorBody,
  connectorProblems,
  connectorValues,
  credentialProblems,
  endpointBody,
  endpointProblems,
  endpointValues,
  errorText,
  makeCode,
  parseJson,
  type ConnectorField,
  type ConnectorValues,
  type EndpointField,
  type EndpointValues,
} from "./payments.logic";

import type {
  AuthType,
  Connector,
  ConnectorCallResult,
  ConnectorEndpoint,
} from "./payments-types";

import {
  JsonBlock,
  ToneBadge,
} from "./payments-ui";

const randomTail = () => Math.random().toString(36).slice(2, 7);

export function ConnectorSheet({
  connector,
  onClose,
}: {
  connector: Connector | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const navigate = useNavigate();
  const showError = useErrorToast();
  const save = useSaveConnector();
  const [values, setValues] = useState<ConnectorValues>(() => connectorValues(connector));
  const [tail] = useState(randomTail);
  const [tried, setTried] = useState(false);
  const problems = connectorProblems(values);
  const set = (patch: Partial<ConnectorValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: ConnectorField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(connector ? "connectors.edit" : "connectors.add")}
      description={t("connectors.addHint")}
      submitLabel={t(connector ? "common.save" : "connectors.create")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(connectorValues(connector))}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const saved = await save.mutateAsync({ id: connector?.id, body: connectorBody(values, connector, makeCode(values.name, tail, "cnx")) });

          toast.success(t("connectors.saved"));
          onClose();
          if (!connector && saved?.id) navigate(`/payments/connectors/${saved.id}`);
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="cnx-name" label={t("connectors.name")} required error={error("name")}>
        <Input id="cnx-name" maxLength={150} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <FormField id="cnx-description" label={t("connectors.descriptionField")}>
        <Textarea id="cnx-description" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
      <FormField id="cnx-url" label={t("connectors.baseUrl")} description={t("connectors.baseUrlHint")} required error={error("base_url")}>
        <Input id="cnx-url" dir="ltr" type="url" placeholder="https://api.example.com" value={values.base_url} onChange={(event) => set({ base_url: event.target.value })} />
      </FormField>
      <FormField id="cnx-auth" label={t("connectors.authType")} description={t("connectors.authTypeHint")}>
        <Select aria-label={t("connectors.authType")} dir={i18n.dir()} value={values.auth_type} onValueChange={(value) => set({ auth_type: value as AuthType })} options={AUTH_TYPES.map((value) => ({ value, label: t(`connectors.auth.${value}`) }))} />
      </FormField>
      {values.auth_type === "api_key_header" && (
        <FormField id="cnx-header" label={t("connectors.headerName")} required error={error("header_name")}>
          <Input id="cnx-header" dir="ltr" placeholder="X-API-Key" value={values.header_name} onChange={(event) => set({ header_name: event.target.value })} />
        </FormField>
      )}
      {values.auth_type === "api_key_query" && (
        <FormField id="cnx-param" label={t("connectors.paramName")} required error={error("param_name")}>
          <Input id="cnx-param" dir="ltr" placeholder="api_key" value={values.param_name} onChange={(event) => set({ param_name: event.target.value })} />
        </FormField>
      )}
      {values.auth_type === "oauth2_client_credentials" && (
        <>
          <FormField id="cnx-token-url" label={t("connectors.tokenUrl")} required error={error("token_url")}>
            <Input id="cnx-token-url" dir="ltr" type="url" placeholder="https://auth.example.com/oauth/token" value={values.token_url} onChange={(event) => set({ token_url: event.target.value })} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="cnx-scope" label={t("connectors.scope")}>
              <Input id="cnx-scope" dir="ltr" value={values.scope} onChange={(event) => set({ scope: event.target.value })} />
            </FormField>
            <FormField id="cnx-client-auth" label={t("connectors.clientAuth")}>
              <Select aria-label={t("connectors.clientAuth")} dir={i18n.dir()} value={values.client_auth} onValueChange={(value) => set({ client_auth: value as "basic" | "body" })} options={(["basic", "body"] as const).map((value) => ({ value, label: t(`connectors.clientAuths.${value}`) }))} />
            </FormField>
          </div>
        </>
      )}
      <FormField id="cnx-headers" label={t("connectors.defaultHeaders")} description={t("connectors.headersHint")} error={error("default_headers")}>
        <Textarea id="cnx-headers" dir="ltr" rows={3} className="font-mono" placeholder={"{\n  \"Accept\": \"application/json\"\n}"} value={values.default_headers} onChange={(event) => set({ default_headers: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="cnx-timeout" label={t("connectors.timeout")} description={t("connectors.timeoutHint")} error={error("timeout_ms")}>
          <Input id="cnx-timeout" inputMode="numeric" dir="ltr" placeholder="10000" value={values.timeout_ms} onChange={(event) => set({ timeout_ms: event.target.value.replace(/\D/g, "").slice(0, 5) })} />
        </FormField>
        <FormField id="cnx-retry" label={t("connectors.retryMax")} description={t("connectors.retryHint")} error={error("retry_max")}>
          <Input id="cnx-retry" inputMode="numeric" dir="ltr" placeholder="0" value={values.retry_max} onChange={(event) => set({ retry_max: event.target.value.replace(/\D/g, "").slice(0, 1) })} />
        </FormField>
        <FormField id="cnx-backoff" label={t("connectors.backoff")} error={error("retry_backoff_ms")}>
          <Input id="cnx-backoff" inputMode="numeric" dir="ltr" placeholder="500" value={values.retry_backoff_ms} onChange={(event) => set({ retry_backoff_ms: event.target.value.replace(/\D/g, "").slice(0, 5) })} />
        </FormField>
      </div>
    </FormSheet>
  );
}

/*
 * Write-only: values go to the server and
 * never come back — only which are set.
 */
export function CredentialsSheet({
  connector,
  fields,
  onClose,
}: {
  connector: Connector;
  fields: string[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useConnectorCredentials();
  const [values, setValues] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const problem = credentialProblems(fields, values);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("connectors.credentialsTitle")}
      description={t("connectors.credentialsHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Object.values(values).some(Boolean)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await save.mutateAsync({ id: connector.id, values: Object.fromEntries(fields.map((field) => [field, values[field]?.trim() ?? ""])) });
          toast.success(t("connectors.credentialsSaved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      {tried && problem && <InfoBanner tone="danger" title={t(problem)} />}
      {fields.map((field) => (
        <FormField key={field} id={`cred-${field}`} label={t(`connectors.credentialFields.${field}`, { defaultValue: t("connectors.credentialFields.other") })} required>
          {field === "username" || field === "client_id" ? (
            <Input id={`cred-${field}`} dir="ltr" autoComplete="off" spellCheck={false} value={values[field] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} />
          ) : (
            <PasswordInput id={`cred-${field}`} autoComplete="new-password" spellCheck={false} showLabel={t("common.show")} hideLabel={t("common.hide")} value={values[field] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} />
          )}
        </FormField>
      ))}
    </FormSheet>
  );
}

function JsonField({
  id,
  label,
  hint,
  value,
  error,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  error?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField id={id} label={label} description={hint} error={error}>
      <Textarea id={id} dir="ltr" rows={4} spellCheck={false} className="font-mono text-xs" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

export function EndpointSheet({
  connectorId,
  endpoint,
  onClose,
}: {
  connectorId: string;
  endpoint: ConnectorEndpoint | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useSaveEndpoint();
  const [values, setValues] = useState<EndpointValues>(() => endpointValues(endpoint));
  const [tail] = useState(randomTail);
  const [tried, setTried] = useState(false);
  const problems = endpointProblems(values);
  const set = (patch: Partial<EndpointValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: EndpointField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const hasBody = values.method !== "GET" && values.method !== "DELETE";

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(endpoint ? "endpoints.edit" : "endpoints.add")}
      description={t("endpoints.addHint", { input: "{{input.x}}", mapped: "{{mapped.x}}" })}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(endpointValues(endpoint))}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ connectorId, id: endpoint?.id, body: endpointBody(values, endpoint, makeCode(values.name, tail, "ep")) });
          toast.success(t("endpoints.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="ep-name" label={t("endpoints.name")} required error={error("name")}>
        <Input id="ep-name" maxLength={150} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <FormField id="ep-method" label={t("endpoints.method")}>
          <Select aria-label={t("endpoints.method")} dir="ltr" value={values.method} onValueChange={(value) => set({ method: value })} options={HTTP_METHODS.map((value) => ({ value, label: value }))} />
        </FormField>
        <FormField id="ep-path" label={t("endpoints.path")} description={t("endpoints.pathHint", { input: "{{input.x}}", mapped: "{{mapped.x}}" })} required error={error("path")}>
          <Input id="ep-path" dir="ltr" className="font-mono" placeholder="/orders/{{input.id}}" value={values.path} onChange={(event) => set({ path: event.target.value })} />
        </FormField>
      </div>
      <InfoBanner tone="neutral" title={t("endpoints.templatesTitle")} description={t("endpoints.templatesHint", { input: "{{input.x}}", mapped: "{{mapped.x}}" })} />
      <div className="grid gap-4 lg:grid-cols-2">
        <JsonField id="ep-query" label={t("endpoints.query")} value={values.query_template} error={error("query_template")} placeholder={"{\n  \"page\": \"{{input.page}}\"\n}"} onChange={(value) => set({ query_template: value })} />
        <JsonField id="ep-headers" label={t("endpoints.headers")} value={values.headers_template} error={error("headers_template")} placeholder={"{\n  \"X-Request\": \"{{input.ref}}\"\n}"} onChange={(value) => set({ headers_template: value })} />
      </div>
      {(hasBody || values.body_template) && (
        <JsonField id="ep-body" label={t("endpoints.body")} hint={t("endpoints.bodyHint")} value={values.body_template} error={error("body_template")} placeholder={"{\n  \"order_no\": \"{{mapped.order_no}}\"\n}"} onChange={(value) => set({ body_template: value })} />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <JsonField id="ep-req-map" label={t("endpoints.requestMapping")} hint={t("endpoints.mappingHint")} value={values.request_mapping} error={error("request_mapping")} placeholder={"[\n  { \"to\": \"order_no\", \"from\": \"number\", \"transform\": \"string\" }\n]"} onChange={(value) => set({ request_mapping: value })} />
        <JsonField id="ep-res-map" label={t("endpoints.responseMapping")} hint={t("endpoints.mappingHint")} value={values.response_mapping} error={error("response_mapping")} placeholder={"[\n  { \"to\": \"status\", \"from\": \"data.state\", \"default\": \"unknown\" }\n]"} onChange={(value) => set({ response_mapping: value })} />
      </div>
      <FormField id="ep-statuses" label={t("endpoints.successStatuses")} description={t("endpoints.successStatusesHint")} error={error("success_statuses")}>
        <Input id="ep-statuses" dir="ltr" placeholder="200, 201" value={values.success_statuses} onChange={(event) => set({ success_statuses: event.target.value })} />
      </FormField>
      <label className="flex items-start gap-2 type-body-sm text-fg">
        <Switch checked={values.idempotent} onCheckedChange={(value) => set({ idempotent: value })} />
        <span>
          {t("endpoints.idempotent")}
          <span className="block type-caption text-fg-secondary">{t("endpoints.idempotentHint")}</span>
        </span>
      </label>
      <label className="flex items-center gap-2 type-body-sm text-fg">
        <Switch checked={values.is_active} onCheckedChange={(value) => set({ is_active: value })} />
        {t("endpoints.activeToggle")}
      </label>
    </FormSheet>
  );
}

export function CallResult({
  result,
}: {
  result: ConnectorCallResult;
}) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const problem = errorText(result.error);

  return (
    <div className="space-y-3 rounded-card border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <ToneBadge tone={result.ok ? "success" : "danger"}>{t(result.ok ? "endpoints.callOk" : "endpoints.callFailed")}</ToneBadge>
        {result.dry_run && <ToneBadge tone="info">{t("endpoints.dryRun")}</ToneBadge>}
        {typeof result.status === "number" && <span className="type-caption text-fg-secondary">{t("logs.httpStatus", { status: result.status })}</span>}
        {typeof result.attempts === "number" && <span className="type-caption text-fg-secondary">{t("logs.attempts", { count: result.attempts })}</span>}
        {typeof result.duration_ms === "number" && <span className="type-caption text-fg-secondary">{t("logs.duration", { value: result.duration_ms.toLocaleString(language) })}</span>}
      </div>
      {problem && <InfoBanner tone="danger" title={t("logs.error")} description={<bdi dir="ltr">{problem}</bdi>} />}
      {result.request !== undefined && result.request !== null && (
        <div className="space-y-1">
          <p className="type-caption font-semibold text-fg-secondary">{t("endpoints.requestPreview")}</p>
          <JsonBlock value={result.request} />
        </div>
      )}
      {result.data !== undefined && result.data !== null && (
        <div className="space-y-1">
          <p className="type-caption font-semibold text-fg-secondary">{t("endpoints.replyData")}</p>
          <JsonBlock value={result.data} />
        </div>
      )}
    </div>
  );
}

/*
 * Works while the connector is off; a dry run
 * shows the request without sending it (§7).
 */
export function TestEndpointSheet({
  connectorId,
  endpoint,
  onClose,
}: {
  connectorId: string;
  endpoint: ConnectorEndpoint;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const test = useTestEndpoint();
  const [input, setInput] = useState("");
  const [dryRun, setDryRun] = useState(true);
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<ConnectorCallResult | null>(null);
  const parsed = parseJson(input, "object");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("endpoints.testTitle", { name: endpoint.name })}
      description={t("endpoints.testHint")}
      submitLabel={t(dryRun ? "endpoints.runDry" : "endpoints.runReal")}
      submitVariant={dryRun ? "primary" : "destructive"}
      isSubmitting={test.isPending}
      isDirty={false}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (parsed.problem) return;

        try {
          setResult(await test.mutateAsync({ connectorId, id: endpoint.id, input: parsed.value, dryRun }));
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <JsonField id="ep-input" label={t("endpoints.input")} hint={t("endpoints.inputHint", { input: "{{input.x}}", mapped: "{{mapped.x}}" })} value={input} error={tried && parsed.problem ? t(parsed.problem) : undefined} placeholder={"{\n  \"id\": \"123\"\n}"} onChange={setInput} />
      <label className="flex items-start gap-2 type-body-sm text-fg">
        <Switch checked={dryRun} onCheckedChange={setDryRun} />
        <span>
          {t("endpoints.dryRunToggle")}
          <span className="block type-caption text-fg-secondary">{t("endpoints.dryRunHint")}</span>
        </span>
      </label>
      {!dryRun && <InfoBanner tone="warning" title={t("endpoints.realWarning")} />}
      {result && <CallResult result={result} />}
    </FormSheet>
  );
}
