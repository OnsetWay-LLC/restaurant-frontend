export interface TenantRuntimeConfig {
  defaultLanguage: string;
}

export async function loadTenantRuntimeConfig(): Promise<TenantRuntimeConfig> {
  // Temporary mock.
  // Later this value will come from Backend / Activation / Provisioning.
  return {
    defaultLanguage: "de",
  };
}