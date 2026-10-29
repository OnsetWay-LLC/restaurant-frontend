import {
  BookLock,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  FormField,
  Select,
} from "@onsetway/ui";

import type {
  Book,
} from "../accounting.types";

/*
 * One open book → its name as a label; more
 * → a picker.
 */
export function BookPicker({
  id,
  books,
  value,
  onChange,
  className,
}: {
  id: string;
  books: readonly Book[];
  value: Book | null;
  onChange: (book: Book) => void;
  className?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  if (!value) {
    return null;
  }

  const label =
    (book: Book) => (book.isMother ? t("books.motherName", { name: book.branchName }) : book.branchName);

  if (books.length < 2) {
    return (
      <p className="inline-flex items-center gap-2 type-body-sm text-fg-secondary">
        <BookLock
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        {t("books.current")}
        <Badge variant="neutral">{label(value)}</Badge>
      </p>
    );
  }

  return (
    <FormField
      id={id}
      label={t("books.picker")}
      className={className ?? "gap-1 sm:w-64"}
    >
      <Select
        aria-label={t("books.picker")}
        dir={i18n.dir()}
        value={value.branchId}
        onValueChange={(next) => {
          const book = books.find((item) => item.branchId === next);

          if (book) {
            onChange(book);
          }
        }}
        options={books.map((book) => ({
          value: book.branchId,
          label: label(book),
        }))}
      />
    </FormField>
  );
}
