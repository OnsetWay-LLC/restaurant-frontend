export type AuthAppId =
  | "restaurant"
  | "pos"
  | "kds"
  | "customer";

export interface AuthAppConfig {
  appId:
    AuthAppId;

  productLabel:
    string;

  afterLoginPath:
    string;
}