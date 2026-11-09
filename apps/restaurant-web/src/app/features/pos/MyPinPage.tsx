import {
  useState,
} from "react";

import {
  KeyRound,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  PageHeader,
  PasswordInput,
  toast,
} from "@onsetway/ui";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useSetMyPin,
} from "./pos-common";

import {
  posErrorCode,
  usePosErrorToast,
} from "./pos-errors";

import {
  myPinProblems,
  type MyPinValues,
} from "./pos-logic";

const EMPTY: MyPinValues = { pin: "", again: "", password: "" };

/*
 * ==========================================
 * MY PIN — /pos/my-pin (POS §1.2)
 * ==========================================
 *
 * The signed-in user sets the PIN they type on
 * the POS devices. Their current password proves
 * it's them. Anyone with POS access may use it.
 */
export function MyPinPage() {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSetMyPin();
  const [values, setValues] = useState<MyPinValues>(EMPTY);
  const [tried, setTried] = useState(false);
  const [wrongPassword, setWrongPassword] = useState(false);
  const problems = myPinProblems(values);
  const dirty = Boolean(values.pin || values.again || values.password);
  const digits = (value: string) => value.replace(/\D/g, "").slice(0, 8);
  const passwordError = wrongPassword ? t("errors.passwordWrong") : tried && problems.password ? t(problems.password) : undefined;

  const submit = async () => {
    setTried(true);

    if (Object.keys(problems).length) return;

    try {
      await save.mutateAsync({ pin: values.pin, password: values.password });
      toast.success(t("myPin.saved"));
      setValues(EMPTY);
      setTried(false);
    } catch (error) {
      if (posErrorCode(error) === "INVALID_CREDENTIALS") setWrongPassword(true);
      else showError(error);
    }
  };

  return (
    <section className="space-y-5">
      <LeavePageGuard when={dirty && !save.isPending} />
      <PageHeader title={t("myPin.title")} description={t("myPin.description")} />
      <InfoBanner tone="info" title={t("pins.rulesTitle")} description={t("pins.rules")} />
      <Card title={t("myPin.formTitle")} description={t("myPin.formHint")}>
        <form
          className="grid gap-4 sm:max-w-md"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <FormField id="my-pin" label={t("pins.pin")} required error={tried && problems.pin ? t(problems.pin) : undefined}>
            <PasswordInput showLabel={t("pins.show")} hideLabel={t("pins.hide")} id="my-pin" inputMode="numeric" autoComplete="new-password" dir="ltr" maxLength={8} value={values.pin} onChange={(event) => setValues({ ...values, pin: digits(event.target.value) })} />
          </FormField>
          <FormField id="my-pin-again" label={t("pins.again")} required error={tried && problems.again ? t(problems.again) : undefined}>
            <PasswordInput showLabel={t("pins.show")} hideLabel={t("pins.hide")} id="my-pin-again" inputMode="numeric" autoComplete="new-password" dir="ltr" maxLength={8} value={values.again} onChange={(event) => setValues({ ...values, again: digits(event.target.value) })} />
          </FormField>
          <FormField id="my-pin-password" label={t("myPin.password")} description={t("myPin.passwordHint")} required error={passwordError}>
            <PasswordInput
              showLabel={t("myPin.showPassword")}
              hideLabel={t("myPin.hidePassword")}
              id="my-pin-password"
              autoComplete="current-password"
              maxLength={200}
              value={values.password}
              onChange={(event) => {
                setWrongPassword(false);
                setValues({ ...values, password: event.target.value });
              }}
            />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" disabled={save.isPending}>
              <KeyRound aria-hidden="true" className="size-4" />
              {save.isPending ? t("common.saving") : t("pins.save")}
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
