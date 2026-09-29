/*
 * ==========================================
 * RESTAURANT PROFILE
 * ==========================================
 *
 * restaurant-profile-and-branches.md §3–5
 */
export interface RestaurantProfileDto {
  id: string;
  name: string;
  legal_name: string | null;
  email: string | null;
  phone: string | null;
  commercial_registration_number: string | null;
  tax_number: string | null;
  country_code: string;
  currency_code: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface RestaurantProfile {
  id: string;
  name: string;
  legalName: string | null;
  email: string | null;
  phone: string | null;
  commercialRegistrationNumber: string | null;
  taxNumber: string | null;
  countryCode: string;
  currencyCode: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

/*
 * PATCH /organization/restaurant: every
 * field optional, at least one.
 */
export type UpdateRestaurantRequestDto = Partial<
  Pick<
    RestaurantProfileDto,
    | "name"
    | "legal_name"
    | "email"
    | "phone"
    | "commercial_registration_number"
    | "tax_number"
    | "country_code"
    | "currency_code"
    | "timezone"
  >
>;

export function mapRestaurantProfile(dto: RestaurantProfileDto): RestaurantProfile {
  return {
    id: dto.id,
    name: dto.name,
    legalName: dto.legal_name,
    email: dto.email,
    phone: dto.phone,
    commercialRegistrationNumber: dto.commercial_registration_number,
    taxNumber: dto.tax_number,
    countryCode: dto.country_code,
    currencyCode: dto.currency_code,
    timezone: dto.timezone,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}
