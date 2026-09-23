export type LanguageDirection = "ltr" | "rtl";

export type OnsetwayApp =
  | "platform"
  | "restaurant"
  | "pos"
  | "kds"
  | "customer";

export interface SupportedLanguage {
  code: string;
  name: string;
  nativeName: string;
  direction: LanguageDirection;
}
