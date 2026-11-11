import {
  useState,
} from "react";

import {
  Send,
  Wand2,
} from "lucide-react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Select,
  Textarea,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

import {
  callOutcome,
  callRequest,
  callTargets,
  inputSkeleton,
  maskSecrets,
} from "./connector-call.logic";

import {
  useCallConnector,
} from "./payments-api";

import {
  errorText,
} from "./payments.logic";

import type {
  Connector,
  ConnectorCallResult,
} from "./payments-types";

import {
  Card,
  JsonBlock,
  ToneBadge,
} from "./payments-ui";

/*
 * ==========================================
 * CONNECTOR — TRY A CALL (N1_PAY §7 actions/call)
 * ==========================================
 *
 * Pick one of the connector's endpoints, write
 * the input as JSON (checked before sending),
 * send for real. The reply shows ok / HTTP
 * status / time / data; credentials never
 * appear (the server never returns them; any
 * secret-looking key is masked here too).
 */
export function ConnectorCallPanel({
  connector,
  enabled,
}: {
  connector: Connector;
  enabled: boolean;
}) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const call = useCallConnector();
  const targets = callTargets(connector.endpoints);
  const [endpointCode, setEndpointCode] = useState(targets[0]?.value ?? "");
  const [input, setInput] = useState(() => inputSkeleton(connector.endpoints?.find((row) => row.code === targets[0]?.value)));
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<ConnectorCallResult | null>(null);
  const draft = callRequest({ endpointCode, input });
  const selected = connector.endpoints?.find((row) => row.code === endpointCode) ?? null;
  const outcome = result ? callOutcome(result) : null;
  const problem = result ? errorText(maskSecrets(result.error)) : null;

  const pick = (code: string) => {
    setEndpointCode(code);
    setResult(null);

    const skeleton = inputSkeleton(connector.endpoints?.find((row) => row.code === code));

    // keep what the user typed; only fill an empty editor
    if (!input.trim()) setInput(skeleton);
  };

  const sendCall = async () => {
    setTried(true);

    const request = callRequest({ endpointCode, input }, createIdempotencyKey());

    if (!request.body) return;

    setResult(null);

    try {
      setResult(await call.mutateAsync({ connectorId: connector.id, body: request.body }));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <Card title={t("connectorCall.title")} description={t("connectorCall.description")}>
      {!enabled && <InfoBanner tone="warning" title={t("connectorCall.disabledTitle")} description={t("connectorCall.disabledHint")} />}
      {targets.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("connectorCall.noEndpoints")}</p>
      ) : (
        <div className="space-y-4">
          <FormField id="cnx-call-endpoint" label={t("connectorCall.endpoint")} required error={tried && draft.problem === "endpoint" ? t("connectorCall.endpointRequired") : undefined}>
            <Select
              aria-label={t("connectorCall.endpoint")}
              dir={i18n.dir()}
              value={endpointCode || undefined}
              placeholder={t("connectorCall.chooseEndpoint")}
              onValueChange={pick}
              options={targets.map((row) => ({ value: row.value, label: `${row.label} · ${row.method}` }))}
            />
          </FormField>
          {selected && <p className="type-caption text-fg-secondary"><bdi dir="ltr" className="break-all font-mono">{`${selected.method?.toUpperCase() ?? ""} ${selected.path}`}</bdi></p>}
          <FormField
            id="cnx-call-input"
            label={t("connectorCall.input")}
            description={t("connectorCall.inputHint", { placeholder: "{{input.x}}" })}
            error={tried && draft.problem && draft.problem !== "endpoint" ? t(draft.problem) : undefined}
          >
            <Textarea
              id="cnx-call-input"
              dir="ltr"
              rows={6}
              spellCheck={false}
              className="font-mono text-xs"
              placeholder={"{\n  \"id\": \"123\"\n}"}
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
          </FormField>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={call.isPending || !enabled} aria-busy={call.isPending || undefined} onClick={() => void sendCall()}>
              <Send aria-hidden="true" className="size-4" />
              {call.isPending ? t("connectorCall.sending") : t("connectorCall.send")}
            </Button>
            <Button variant="ghost" disabled={call.isPending} onClick={() => setInput(inputSkeleton(selected))}>
              <Wand2 aria-hidden="true" className="size-4" />
              {t("connectorCall.fillTemplate")}
            </Button>
          </div>
          <p className="type-caption text-fg-secondary">{t("connectorCall.realWarning")}</p>
          {result && outcome && (
            <div className="space-y-3 rounded-card border border-border p-3" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                <ToneBadge tone={outcome === "ok" ? "success" : outcome === "rejected" ? "warning" : "danger"}>{t(`connectorCall.outcomes.${outcome}`)}</ToneBadge>
                {typeof result.status === "number" && <span className="type-caption text-fg-secondary">{t("logs.httpStatus", { status: result.status })}</span>}
                {typeof result.duration_ms === "number" && <span className="type-caption text-fg-secondary">{t("logs.duration", { value: result.duration_ms.toLocaleString(language) })}</span>}
                {typeof result.attempts === "number" && <span className="type-caption text-fg-secondary">{t("logs.attempts", { count: result.attempts })}</span>}
              </div>
              {problem && <InfoBanner tone="danger" title={t("logs.error")} description={<bdi dir="ltr">{problem}</bdi>} />}
              <div className="space-y-1">
                <p className="type-caption font-semibold text-fg-secondary">{t("endpoints.replyData")}</p>
                <JsonBlock value={maskSecrets(result.data)} />
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
