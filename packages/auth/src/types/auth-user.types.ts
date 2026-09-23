export interface AuthUser {
  id:
    string;

  email:
    string;

  fullName:
    string;

  defaultBranchId:
    string
    | null;

  mustChangePassword:
    boolean;

  mfaEnabled:
    boolean;
}