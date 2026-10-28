import type {
  BrandingContact,
  SocialNetwork,
} from "../branding/branding.types";

import {
  pickText,
} from "../menu/localized";

import {
  CONTACT_ICONS,
  hasContact,
  SOCIAL_ICONS,
  whatsappLink,
} from "../shared/contact";

import {
  useDigital,
} from "./digital-context";

/*
 * ==========================================
 * BOTTOM OF THE QR MENU
 * ==========================================
 *
 * Call, WhatsApp, mail, website, socials, the
 * address and the owner's closing line.
 */
export interface MenuFooterProps {
  contact: BrandingContact;
  footerText: string;
  menuLanguages: string[];
  name: string;
}

export function MenuFooter({ contact, footerText, menuLanguages, name }: MenuFooterProps) {
  const { t, language } = useDigital();
  const address = pickText(contact.address, language, menuLanguages);

  if (!hasContact(contact) && !footerText) {
    return <div className="h-28" />;
  }

  const actions = [
    contact.phone && { key: "call", href: `tel:${contact.phone}`, label: t("contact.call"), Icon: CONTACT_ICONS.phone },
    contact.whatsapp && { key: "whatsapp", href: whatsappLink(contact.whatsapp), label: t("contact.whatsapp"), Icon: CONTACT_ICONS.whatsapp },
    contact.email && { key: "email", href: `mailto:${contact.email}`, label: t("contact.email"), Icon: CONTACT_ICONS.email },
    contact.website && { key: "website", href: contact.website, label: t("contact.website"), Icon: CONTACT_ICONS.website },
  ].filter(Boolean) as { key: string; href: string; label: string; Icon: React.ComponentType<{ className?: string }> }[];

  const socials = (Object.entries(contact.social) as [SocialNetwork, string][]).filter(([, link]) => link);

  return (
    <footer className="mt-10 px-4 pb-28">
      <div className="rounded-3xl bg-(--mr-surface) p-5 text-center ring-1 ring-(--mr-border)">
        <p className="text-xs font-bold tracking-[0.2em] text-(--mr-accent-text) uppercase">{t("contact.title")}</p>
        <p className="mt-1 text-xl font-bold" style={{ fontFamily: "var(--mr-font-brand)" }}>
          {name}
        </p>

        {actions.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {actions.map(({ key, href, label, Icon }) => (
              <a
                key={key}
                href={href}
                target={key === "website" ? "_blank" : undefined}
                rel="noreferrer"
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-(--mr-primary-soft) text-sm font-bold text-(--mr-primary-text)"
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </a>
            ))}
          </div>
        )}

        {socials.length > 0 && (
          <div className="mt-4 flex justify-center gap-2">
            {socials.map(([network, link]) => {
              const Icon = SOCIAL_ICONS[network];

              return (
                <a key={network} href={link} target="_blank" rel="noreferrer" aria-label={network} className="flex size-10 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary)">
                  <Icon className="size-4" aria-hidden />
                </a>
              );
            })}
          </div>
        )}

        {address && (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-(--mr-muted)">
            <CONTACT_ICONS.address className="size-4 shrink-0" aria-hidden="true" />
            {address}
          </p>
        )}

        {footerText && <p className="mt-4 text-sm text-(--mr-muted) italic">{footerText}</p>}
      </div>
    </footer>
  );
}
