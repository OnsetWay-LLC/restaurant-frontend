import {
  useState,
  type BaseSyntheticEvent,
} from "react";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from "react-hook-form";

import type {
  z,
} from "zod";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  mapServerError,
  type FieldCodeMap,
  type FormAlert,
} from "./server-errors";

export interface UseServerFormOptions<TValues extends FieldValues> {
  schema: z.ZodType<TValues, TValues>;

  defaultValues: DefaultValues<TValues>;

  /*
   * Backend error code → field name, e.g.
   * { BRANCH_CODE_ALREADY_EXISTS: "code" }.
   */
  fieldCodes?: FieldCodeMap<Path<TValues>>;
}

export interface UseServerFormResult<TValues extends FieldValues> {
  form: UseFormReturn<TValues>;

  /*
   * Top-of-form alert (codes without a field).
   */
  alert: FormAlert | null;

  clearAlert: () => void;

  /*
   * onSubmit handler: validates, runs `save`,
   * and maps a Backend error to the right
   * field or to the alert.
   */
  submit: (
    save: (values: TValues) => Promise<void>,
  ) => (event?: BaseSyntheticEvent) => Promise<void>;
}

/*
 * ==========================================
 * USE SERVER FORM
 * ==========================================
 *
 * react-hook-form + zod + Backend error codes.
 * Field messages are translated keys
 * (errors namespace), so they follow the
 * current language.
 */
export function useServerForm<TValues extends FieldValues>({
  schema,
  defaultValues,
  fieldCodes = {},
}: UseServerFormOptions<TValues>): UseServerFormResult<TValues> {
  const { t } = useTranslation("errors");

  const [alert, setAlert] = useState<FormAlert | null>(null);

  const form = useForm<TValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onTouched",
  });

  function submit(save: (values: TValues) => Promise<void>) {
    return form.handleSubmit(async (values) => {
      setAlert(null);

      try {
        await save(values);
      } catch (error) {
        const mapped = mapServerError(error, fieldCodes);

        if (mapped.field) {
          form.setError(
            mapped.field.name,
            { type: "server", message: t(mapped.field.messageKey) },
            { shouldFocus: true },
          );
        }

        if (mapped.alert) {
          setAlert(mapped.alert);
        }
      }
    });
  }

  return {
    form,
    alert,
    clearAlert: () => setAlert(null),
    submit,
  };
}
