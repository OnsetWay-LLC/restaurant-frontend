import {
  useEffect,
  useMemo,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  applyTemplate,
  createDefaultBranding,
} from "../branding/branding-defaults";

import {
  rolesInUse,
} from "../branding/branding-mapper";

import {
  CATEGORY_STYLES,
  COLOR_COUNTS,
  MENU_TEMPLATES,
  PAGE_SIZES,
} from "../branding/branding.types";

import type {
  BrandingDisplay,
  ColorCount,
  MenuBranding,
  MenuMedium,
  PaletteRole,
} from "../branding/branding.types";

import {
  DigitalMenu,
} from "../digital/DigitalMenu";

import {
  MENU_FONTS,
} from "../fonts/font-catalog";

import {
  loadMenuFonts,
} from "../fonts/font-loader";

import {
  createSampleMenu,
} from "../menu/sample-menu";

import {
  PrintPreview,
} from "../print/PrintMenu";

import {
  printMenu,
} from "../print/print-menu";

import {
  printStyleOf,
  printsAsTrifold,
} from "../branding/templates";

import {
  normalizeHex,
} from "../theme/color";

import {
  extractPalette,
  paletteFromLogo,
  readImagePixels,
} from "../theme/extract";

import {
  checkPalette,
} from "../theme/palette";

import {
  PALETTE_PRESETS,
} from "../theme/presets";


import {
  BUILDER_KINDS,
} from "../builder/layer-art";

import {
  defaultSetup,
} from "../builder/ingredients";

const SAMPLE_BUILDERS = Object.fromEntries(BUILDER_KINDS.map((kind) => [kind, defaultSetup(kind)]));

/*
 * ==========================================
 * MENU STUDIO BENCH (T1–T3 manual test)
 * ==========================================
 *
 * A developer bench, NOT the owner's screen
 * (that is the T4 wizard, in the owner's
 * language, with the final design). Every
 * engine piece wired to plain controls, next
 * to the REAL QR menu and printed menu.
 */

const ROLE_LABEL: Record<PaletteRole, string> = {
  primary: "Primary",
  accent: "Accent",
  background: "Page",
  surface: "Cards",
  text: "Text",
};

const DISPLAY_LABEL: Record<keyof Omit<BrandingDisplay, "categoryStyle">, string> = {
  showImages: "Photos",
  showDescriptions: "Descriptions",
  showPrices: "Prices",
  showCalories: "Calories",
  showAllergens: "Allergens",
  showBadges: "Badges",
};

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border border-border p-3">
      <h3 className="text-sm font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-lg border px-2.5 py-1 text-xs ${on ? "border-brand-primary bg-brand-primary/10 font-bold" : "border-border"}`}>
      {children}
    </button>
  );
}

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs">
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function MenuStudio() {
  const [branding, setBranding] = useState<MenuBranding>(() => {
    const start = createDefaultBranding("editorial");

    start.texts.tagline = { ar: "قهوة طيبة، مزاج أطيب", en: "Good coffee, great vibes" };
    start.texts.footer = { ar: "شكرًا لزيارتكم", en: "Thank you for visiting" };
    start.contact = {
      ...start.contact,
      phone: "+962790000000",
      whatsapp: "+962790000000",
      website: "https://onsetway.example",
      address: { ar: "عمّان، شارع الرينبو", en: "Rainbow St, Amman" },
      social: { instagram: "https://instagram.com/onsetway.cafe", tiktok: "https://tiktok.com/@onsetway" },
    };

    return start;
  });
  const [drafts, setDrafts] = useState<Partial<Record<PaletteRole, string>>>({});
  const [view, setView] = useState<MenuMedium>("digital");
  const [language, setLanguage] = useState("ar");
  const [languages, setLanguages] = useState("ar,en");
  const [intro, setIntro] = useState(0);

  const menu = useMemo(() => createSampleMenu({ menuLanguages: languages.split(","), builders: SAMPLE_BUILDERS }), [languages]);
  const issues = checkPalette(branding.colors, branding.colorCount);

  useEffect(() => {
    void loadMenuFonts(MENU_FONTS.map((font) => font.id));
  }, []);

  const setColor = (role: PaletteRole, value: string) => {
    setDrafts((current) => ({ ...current, [role]: value }));

    const hex = normalizeHex(value);

    if (hex) {
      setBranding((current) => ({ ...current, colors: { ...current.colors, [role]: hex } }));
    }
  };

  const onLogo = async (file: File | undefined) => {
    if (!file) {
      return;
    }

    const found = extractPalette(await readImagePixels(file));

    setBranding((current) => ({
      ...current,
      logoUrl: URL.createObjectURL(file),
      colorCount: 5,
      colors: { ...current.colors, ...paletteFromLogo(found) },
    }));
    setDrafts({});
  };

  const setDisplay = (medium: MenuMedium, patch: Partial<MenuBranding["digital"] & MenuBranding["print"]>) =>
    setBranding((current) => ({ ...current, [medium]: { ...current[medium], ...patch } }));

  const medium = branding[view];

  return (
    <div className="grid min-h-screen gap-6 p-5 text-fg lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-3">
        <Panel title="Template">
          <div className="flex gap-2">
            {MENU_TEMPLATES.map((template) => (
              <Pill
                key={template}
                on={branding.template === template}
                onClick={() => {
                  setBranding((current) => applyTemplate(current, template));
                  setDrafts({});
                }}
              >
                {template}
              </Pill>
            ))}
          </div>
        </Panel>

        <Panel title="Colors">
          <div className="flex gap-1.5">
            {COLOR_COUNTS.map((count) => (
              <Pill key={count} on={branding.colorCount === count} onClick={() => setBranding((current) => ({ ...current, colorCount: count as ColorCount }))}>
                {count}
              </Pill>
            ))}
          </div>
          {rolesInUse(branding.colorCount).map((role) => (
            <label key={role} className="flex items-center gap-2 text-xs">
              <input type="color" value={branding.colors[role]} onChange={(event) => setColor(role, event.target.value)} className="size-7 cursor-pointer" />
              <span className="w-14">{ROLE_LABEL[role]}</span>
              <input
                value={drafts[role] ?? branding.colors[role]}
                onChange={(event) => setColor(role, event.target.value)}
                className={`w-24 rounded border px-2 py-0.5 font-mono ${normalizeHex(drafts[role] ?? branding.colors[role]) ? "border-border" : "border-red-500"}`}
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-1.5">
            {PALETTE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={preset.id}
                onClick={() => {
                  setBranding((current) => ({ ...current, colorCount: 5, colors: { ...preset.colors } }));
                  setDrafts({});
                }}
                className="flex overflow-hidden rounded border border-border"
              >
                {Object.values(preset.colors).map((color) => (
                  <span key={color} className="h-6 w-3.5" style={{ background: color }} />
                ))}
              </button>
            ))}
          </div>
          {issues.map((issue) => (
            <div key={issue.kind} className="flex flex-wrap items-center gap-2 rounded border border-amber-400 bg-amber-50 p-1.5 text-xs text-amber-900">
              <span>
                {issue.kind} {issue.ratio}:1
              </span>
              {issue.role && issue.suggestion && (
                <button type="button" className="rounded border border-amber-500 px-1.5" onClick={() => setColor(issue.role!, issue.suggestion!)}>
                  Fix → {issue.suggestion}
                </button>
              )}
            </div>
          ))}
        </Panel>

        <Panel title="Logo (also suggests colors)">
          <input type="file" accept="image/png,image/jpeg,image/webp" className="text-xs" onChange={(event) => void onLogo(event.target.files?.[0])} />
        </Panel>

        <Panel title={`Fonts — ${view}`}>
          {(["heading", "body"] as const).map((slot) => (
            <label key={slot} className="flex items-center gap-2 text-xs">
              <span className="w-14">{slot}</span>
              <select
                value={branding.fonts[view][slot]}
                onChange={(event) =>
                  setBranding((current) => ({ ...current, fonts: { ...current.fonts, [view]: { ...current.fonts[view], [slot]: event.target.value } } }))
                }
                className="flex-1 rounded border border-border px-1 py-0.5"
              >
                {MENU_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.latinFamily} + {font.arabicFamily}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </Panel>

        <Panel title={`What shows — ${view}`}>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(DISPLAY_LABEL) as (keyof typeof DISPLAY_LABEL)[]).map((key) => (
              <Toggle key={key} on={medium[key]} label={DISPLAY_LABEL[key]} onChange={(value) => setDisplay(view, { [key]: value })} />
            ))}
          </div>
          <div className="flex gap-1.5 text-xs">
            Section:
            {CATEGORY_STYLES.map((style) => (
              <Pill key={style} on={medium.categoryStyle === style} onClick={() => setDisplay(view, { categoryStyle: style })}>
                {style}
              </Pill>
            ))}
          </div>
          {view === "digital" ? (
            <div className="grid grid-cols-2 gap-1.5">
              <Toggle on={branding.digital.introAnimation} label="Opening animation" onChange={(value) => setDisplay("digital", { introAnimation: value })} />
              <Toggle on={branding.digital.orderingEnabled} label="Ordering (cart)" onChange={(value) => setDisplay("digital", { orderingEnabled: value })} />
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex gap-1.5 text-xs">
                Paper:
                {PAGE_SIZES.map((size) => (
                  <Pill key={size} on={branding.print.pageSize === size} onClick={() => setDisplay("print", { pageSize: size })}>
                    {size}
                  </Pill>
                ))}
              </div>
              <Toggle on={branding.print.includeQr} label="QR to the digital menu" onChange={(value) => setDisplay("print", { includeQr: value })} />
            </div>
          )}
        </Panel>

        <Panel title="Languages">
          <div className="flex flex-wrap gap-1.5 text-xs">
            Menu:
            {["ar,en", "en,ar", "ar", "en", "tr,en"].map((value) => (
              <Pill key={value} on={languages === value} onClick={() => setLanguages(value)}>
                {value}
              </Pill>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            Guest:
            {["ar", "en", "de", "tr"].map((value) => (
              <Pill key={value} on={language === value} onClick={() => setLanguage(value)}>
                {value}
              </Pill>
            ))}
          </div>
        </Panel>
      </div>

      <div className="min-w-0 space-y-3">
        <div className="flex items-center gap-2">
          <Pill on={view === "digital"} onClick={() => setView("digital")}>
            QR menu (digital)
          </Pill>
          <Pill on={view === "print"} onClick={() => setView("print")}>
            Printed menu
          </Pill>
          <span className="flex-1" />
          {view === "digital" ? (
            <Pill on={false} onClick={() => setIntro((value) => value + 1)}>
              ▶ Replay opening
            </Pill>
          ) : (
            <Pill on={false} onClick={() => void printMenu(document.querySelector<HTMLElement>(".mr-print-root"), { pageSize: branding.print.pageSize, landscape: printsAsTrifold(printStyleOf(branding)) })}>
              🖨 Print
            </Pill>
          )}
        </div>

        {view === "digital" ? (
          <div className="mx-auto h-[780px] w-[390px] overflow-hidden rounded-[2.75rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-2xl">
            <div className="h-full overflow-hidden rounded-[2rem]">
              <DigitalMenu
                branding={branding}
                menu={menu}
                language={language}
                restaurantName={{ ar: "مقهى أونست", en: "Onset Café", tr: "Onset Café" }}
                preview
                introKey={intro}
              />
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-neutral-200 p-6">
            <PrintPreview
              branding={branding}
              menu={menu}
              language={language}
              restaurantName={{ ar: "مقهى أونست", en: "Onset Café", tr: "Onset Café" }}
              qrUrl="https://onsetway.example/menu/AB01"
            />
          </div>
        )}
      </div>
    </div>
  );
}

const meta = {
  title: "Menu renderer/Menu studio (bench)",
  component: MenuStudio,
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof MenuStudio>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Bench: Story = {};
