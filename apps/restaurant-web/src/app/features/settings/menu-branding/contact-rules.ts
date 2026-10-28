/*
 * Same checks as the (proposed) server:
 * links are full https addresses, emails
 * have a name, an @ and a domain.
 */
const HTTPS_URL = /^https:\/\/[^\s/$.?#][^\s]*\.[^\s]+$/i;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isHttpsUrl(value: string): boolean {
  return HTTPS_URL.test(value.trim());
}

export function isEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}
