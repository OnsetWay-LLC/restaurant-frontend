import { useState } from "react";

import { Contact, Globe, Mail, MapPin, MessageSquareQuote } from "lucide-react";

import { FaFacebookF, FaInstagram, FaSnapchat, FaTiktok, FaXTwitter, FaYoutube } from "react-icons/fa6";

import { useTranslation } from "@onsetway/i18n";

import { SOCIAL_NETWORKS } from "@onsetway/menu-renderer";

import type { MenuBranding, SocialNetwork } from "@onsetway/menu-renderer";

import { Checkbox, FormField, Input, isValidPhone } from "@onsetway/ui";

import { PhoneField } from "../../../../lib/phone-field";

import { useBrandingPage } from "../branding-page-context";

import { LocalizedInputs } from "../components/LocalizedInputs";

import { ShowOn } from "../components/ShowOn";

import { StepCard } from "../components/StepCard";

import { isHttpsUrl, isEmail } from "../contact-rules";

/*
 * ==========================================
 * STEP 6 — HOW GUESTS REACH YOU
 * ==========================================
 *
 * Shown at the foot of the QR menu (tappable)
 * and on the printed menu (with the QR).
 * Texts that guests read — welcome line,
 * address, closing line — are written once
 * per menu language.
 *
 * A value reaches the draft only when it is
 * valid (or empty), so autosave never sends a
 * half-typed link.
 */
const SOCIAL_ICONS: Record<SocialNetwork, typeof FaInstagram> = {
  instagram: FaInstagram,
  facebook: FaFacebookF,
  tiktok: FaTiktok,
  x: FaXTwitter,
  snapchat: FaSnapchat,
  youtube: FaYoutube,
};

type ContactInfo = MenuBranding["contact"];

export function ContactStep() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();

  // what the owner typed, even when not valid yet
  const [draft, setDraft] = useState(() => ({
    phone: branding.contact.phone,
    whatsapp: branding.contact.whatsapp,
    email: branding.contact.email,
    website: branding.contact.website,
    social: { ...branding.contact.social } as Partial<Record<SocialNetwork, string>>,
  }));
  const [sameWhatsapp, setSameWhatsapp] = useState(Boolean(branding.contact.phone) && branding.contact.phone === branding.contact.whatsapp);

  const commit = (patch: Partial<ContactInfo>) =>
    update((current) => ({
      ...current,
      contact: { ...current.contact, ...patch },
    }));

  const valid = {
    phone: !draft.phone || isValidPhone(draft.phone),
    whatsapp: sameWhatsapp || !draft.whatsapp || isValidPhone(draft.whatsapp),
    email: !draft.email || isEmail(draft.email),
    website: !draft.website || isHttpsUrl(draft.website),
  };

  const setPhone = (value: string) => {
    setDraft((current) => ({ ...current, phone: value }));

    if (!value || isValidPhone(value)) {
      commit(sameWhatsapp ? { phone: value, whatsapp: value } : { phone: value });
    }
  };

  const setWhatsapp = (value: string) => {
    setDraft((current) => ({ ...current, whatsapp: value }));

    if (!value || isValidPhone(value)) {
      commit({ whatsapp: value });
    }
  };

  const setText = (key: "email" | "website", value: string, ok: (value: string) => boolean) => {
    setDraft((current) => ({ ...current, [key]: value }));

    if (!value || ok(value.trim())) {
      commit({ [key]: value.trim() });
    }
  };

  const setSocial = (network: SocialNetwork, value: string) => {
    setDraft((current) => ({
      ...current,
      social: { ...current.social, [network]: value },
    }));

    if (!value || isHttpsUrl(value.trim())) {
      update((current) => ({
        ...current,
        contact: {
          ...current.contact,
          social: { ...current.contact.social, [network]: value.trim() },
        },
      }));
    }
  };

  return (
    <StepCard step="contact" icon={<Contact />}>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <FormField id="contact-phone" label={t("contact.phone")} error={valid.phone ? undefined : t("contact.invalidPhone")}>
            <PhoneField id="contact-phone" value={draft.phone} onChange={setPhone} isInvalid={!valid.phone} disabled={!canEdit} />
          </FormField>
          <ShowOn field="phone" />
        </div>

        <div className="space-y-2">
          <FormField id="contact-whatsapp" label={t("contact.whatsapp")} error={valid.whatsapp ? undefined : t("contact.invalidPhone")}>
            <PhoneField id="contact-whatsapp" value={sameWhatsapp ? draft.phone : draft.whatsapp} onChange={setWhatsapp} isInvalid={!valid.whatsapp} disabled={!canEdit || sameWhatsapp} />
          </FormField>
          <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
            <Checkbox
              checked={sameWhatsapp}
              disabled={!canEdit}
              onCheckedChange={(checked) => {
                const on = checked === true;

                setSameWhatsapp(on);
                commit({
                  whatsapp: on ? branding.contact.phone : draft.whatsapp && isValidPhone(draft.whatsapp) ? draft.whatsapp : "",
                });
              }}
            />
            {t("contact.samePhone")}
          </label>
          <ShowOn field="whatsapp" />
        </div>

        <div className="space-y-2">
          <FormField id="contact-email" label={t("contact.email")} error={valid.email ? undefined : t("contact.invalidEmail")}>
            <Input
              id="contact-email"
              type="email"
              dir="ltr"
              startIcon={<Mail />}
              value={draft.email}
              disabled={!canEdit}
              isInvalid={!valid.email}
              onChange={(event) => setText("email", event.target.value, isEmail)}
            />
          </FormField>
          <ShowOn field="email" />
        </div>

        <div className="space-y-2">
          <FormField id="contact-website" label={t("contact.website")} description={t("contact.httpsHint")} error={valid.website ? undefined : t("contact.invalidUrl")}>
            <Input
              id="contact-website"
              dir="ltr"
              startIcon={<Globe />}
              placeholder="https://"
              value={draft.website}
              disabled={!canEdit}
              isInvalid={!valid.website}
              onChange={(event) => setText("website", event.target.value, isHttpsUrl)}
            />
          </FormField>
          <ShowOn field="website" />
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="type-label font-semibold text-fg">{t("contact.socialTitle")}</h3>
          <p className="type-caption text-fg-muted">{t("contact.socialHint")}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {SOCIAL_NETWORKS.map((network) => {
            const Icon = SOCIAL_ICONS[network];
            const value = draft.social[network] ?? "";
            const ok = !value || isHttpsUrl(value.trim());

            return (
              <div key={network} className="space-y-2">
                <FormField id={`social-${network}`} label={t(`contact.networks.${network}`)} error={ok ? undefined : t("contact.invalidUrl")}>
                  <Input
                    id={`social-${network}`}
                    dir="ltr"
                    startIcon={<Icon />}
                    placeholder={t(`contact.placeholders.${network}`)}
                    value={value}
                    disabled={!canEdit}
                    isInvalid={!ok}
                    onChange={(event) => setSocial(network, event.target.value)}
                  />
                </FormField>
                <ShowOn field={network} />
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <LocalizedInputs
          id="tagline"
          label={t("contact.tagline")}
          hint={t("contact.taglineHint")}
          max={120}
          value={branding.texts.tagline}
          onChange={(next) =>
            update((current) => ({
              ...current,
              texts: { ...current.texts, tagline: next },
            }))
          }
        />
        <LocalizedInputs
          id="footer"
          label={t("contact.footer")}
          hint={t("contact.footerHint")}
          max={300}
          value={branding.texts.footer}
          onChange={(next) =>
            update((current) => ({
              ...current,
              texts: { ...current.texts, footer: next },
            }))
          }
        />
        <div className="lg:col-span-2">
          <LocalizedInputs id="address" label={t("contact.address")} hint={t("contact.addressHint")} max={300} value={branding.contact.address} onChange={(next) => commit({ address: next })}>
            <ShowOn field="address" />
          </LocalizedInputs>
        </div>
      </section>

      <p className="flex items-center gap-2 type-caption text-fg-muted">
        <MapPin className="size-3.5" aria-hidden="true" />
        <MessageSquareQuote className="size-3.5" aria-hidden="true" />
        {t("contact.whereShown")}
      </p>
    </StepCard>
  );
}
