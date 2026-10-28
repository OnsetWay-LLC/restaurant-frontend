import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  applyTemplate,
  createDefaultBranding,
} from "../branding/branding-defaults";

import {
  MENU_TEMPLATES,
} from "../branding/branding.types";

import type {
  MenuBranding,
  MenuTemplate,
} from "../branding/branding.types";

import {
  DigitalMenu,
} from "../digital/DigitalMenu";

import {
  createSampleMenu,
} from "../menu/sample-menu";

import {
  PrintPreview,
} from "../print/PrintMenu";


import {
  BUILDER_KINDS,
} from "../builder/layer-art";

import {
  defaultSetup,
} from "../builder/ingredients";

const SAMPLE_BUILDERS = Object.fromEntries(BUILDER_KINDS.map((kind) => [kind, defaultSetup(kind)]));

/*
 * ==========================================
 * THE TWO MENUS, ONE TEMPLATE AT A TIME
 * ==========================================
 *
 * Full-screen, for checking at a real phone
 * size (Digital) or a desk (Print). Controls:
 * template, language, photos on/off.
 */
interface ScreenArgs {
  template: MenuTemplate;
  language: "ar" | "en";
  photos: boolean;
  intro: boolean;
  categoryImages: boolean;
}

function brandingFor(args: ScreenArgs): MenuBranding {
  const branding = applyTemplate(createDefaultBranding(), args.template);

  branding.texts.tagline = { ar: "قهوة طيبة، مزاج أطيب", en: "Good coffee, great vibes" };
  branding.texts.footer = { ar: "شكرًا لزيارتكم", en: "Thank you for visiting" };
  branding.contact = {
    ...branding.contact,
    phone: "+962790000000",
    whatsapp: "+962790000000",
    website: "https://onsetway.example",
    address: { ar: "عمّان، شارع الرينبو", en: "Rainbow St, Amman" },
    social: { instagram: "https://instagram.com/onsetway.cafe", tiktok: "https://tiktok.com/@onsetway" },
  };
  branding.digital = { ...branding.digital, showImages: args.photos, introAnimation: args.intro, categoryStyle: args.categoryImages ? "title_image" : "title" };
  branding.print = { ...branding.print, showImages: args.photos, categoryStyle: args.categoryImages ? "title_image" : "title" };

  return branding;
}

const NAME = { ar: "مقهى أونست", en: "Onset Café" };
const menu = createSampleMenu({ menuLanguages: ["ar", "en"], builders: SAMPLE_BUILDERS });

function DigitalScreen(args: ScreenArgs) {
  return (
    <div className="-m-6 h-screen">
      <DigitalMenu branding={brandingFor(args)} menu={menu} language={args.language} restaurantName={NAME} preview />
    </div>
  );
}

function PrintScreen(args: ScreenArgs) {
  return (
    <div className="-m-6 min-h-screen bg-neutral-200 p-6">
      <PrintPreview branding={brandingFor(args)} menu={menu} language={args.language} restaurantName={NAME} qrUrl="https://onsetway.example/menu/AB01" />
    </div>
  );
}

const meta = {
  title: "Menu renderer/Menus",
  parameters: { layout: "fullscreen" },
  args: { template: "editorial", language: "ar", photos: true, intro: false, categoryImages: true },
  argTypes: {
    template: { control: "inline-radio", options: [...MENU_TEMPLATES] },
    language: { control: "inline-radio", options: ["ar", "en"] },
  },
} satisfies Meta<ScreenArgs>;

export default meta;

type Story = StoryObj<ScreenArgs>;

export const Digital: Story = { render: (args) => <DigitalScreen {...args} /> };

export const Print: Story = { render: (args) => <PrintScreen {...args} />, args: { photos: false, categoryImages: false } };
