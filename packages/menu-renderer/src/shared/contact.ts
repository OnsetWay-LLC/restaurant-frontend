import {
  Globe,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";

import {
  FaFacebookF,
  FaInstagram,
  FaSnapchat,
  FaTiktok,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";

import type {
  ComponentType,
} from "react";

import type {
  BrandingContact,
  ContactField,
  MenuMedium,
  SocialNetwork,
} from "../branding/branding.types";

/*
 * ==========================================
 * THE RESTAURANT'S WAYS TO BE REACHED
 * ==========================================
 *
 * Shared by the QR menu (tappable) and the
 * printed one (readable handles).
 */

export const SOCIAL_ICONS: Record<SocialNetwork, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  instagram: FaInstagram,
  facebook: FaFacebookF,
  tiktok: FaTiktok,
  x: FaXTwitter,
  snapchat: FaSnapchat,
  youtube: FaYoutube,
};

export const CONTACT_ICONS = { phone: Phone, whatsapp: FaWhatsapp, email: Mail, website: Globe, address: MapPin };

/*
 * "https://instagram.com/onsetway/" → "@onsetway"
 * (printed menus show a handle, not a link).
 */
export function socialHandle(link: string): string {
  try {
    const url = new URL(link);
    const path = url.pathname.split("/").filter(Boolean);

    return path.length ? `@${path[path.length - 1].replace(/^@/, "")}` : url.hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}

export function websiteLabel(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}

export function whatsappLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

export function hasContact(contact: BrandingContact): boolean {
  return Boolean(
    contact.phone || contact.whatsapp || contact.email || contact.website || Object.keys(contact.address).length || Object.values(contact.social).some(Boolean),
  );
}

export interface ContactLine {
  key: string;
  icons: ComponentType<{ className?: string; "aria-hidden"?: boolean }>[];
  text: string;
}

/*
 * Lines for a printed menu, in reading order.
 * Phone and WhatsApp on the same number print
 * once, with both icons.
 */
export function contactLines(contact: BrandingContact): ContactLine[] {
  const lines: ContactLine[] = [];
  const sameNumber = contact.phone && contact.whatsapp && contact.phone.replace(/\D/g, "") === contact.whatsapp.replace(/\D/g, "");

  if (contact.phone) {
    lines.push({ key: "phone", icons: sameNumber ? [CONTACT_ICONS.phone, CONTACT_ICONS.whatsapp] : [CONTACT_ICONS.phone], text: contact.phone });
  }

  if (contact.whatsapp && !sameNumber) {
    lines.push({ key: "whatsapp", icons: [CONTACT_ICONS.whatsapp], text: contact.whatsapp });
  }

  if (contact.email) {
    lines.push({ key: "email", icons: [CONTACT_ICONS.email], text: contact.email });
  }

  if (contact.website) {
    lines.push({ key: "website", icons: [CONTACT_ICONS.website], text: websiteLabel(contact.website) });
  }

  for (const [network, link] of Object.entries(contact.social) as [SocialNetwork, string][]) {
    if (link) {
      lines.push({ key: network, icons: [SOCIAL_ICONS[network]], text: socialHandle(link) });
    }
  }

  return lines;
}

/*
 * The contact info as one menu shows it: what
 * the owner hid from this medium is blanked.
 */
export function contactFor(contact: BrandingContact, medium: MenuMedium): BrandingContact {
  const shows = (field: ContactField) => contact.show[field]?.[medium] ?? true;
  const social: BrandingContact["social"] = {};

  for (const [network, link] of Object.entries(contact.social) as [SocialNetwork, string][]) {
    if (link && shows(network)) {
      social[network] = link;
    }
  }

  return {
    ...contact,
    phone: shows("phone") ? contact.phone : "",
    whatsapp: shows("whatsapp") ? contact.whatsapp : "",
    email: shows("email") ? contact.email : "",
    website: shows("website") ? contact.website : "",
    address: shows("address") ? contact.address : {},
    social,
  };
}
