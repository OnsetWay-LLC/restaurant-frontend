/*
 * APR v1.0 §2: the owner sets the policies;
 * the owner, general manager and auditor read
 * them. Signing has no permission of its own:
 * the policy says who signs.
 */
export const APR = {
  policyView: "apr.policy.view",
  policyConfigure: "apr.policy.configure",
} as const;
