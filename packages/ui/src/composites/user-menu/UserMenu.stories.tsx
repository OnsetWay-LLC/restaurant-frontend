import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  UserMenu,
} from "./UserMenu";

const meta = {
  title:
    "Composite Components/UserMenu",

  component:
    UserMenu,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    name:
      "Rama Masarweh",

    ariaLabel:
      "User menu",

    items: [],
  },
} satisfies Meta<
  typeof UserMenu
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

function UserMenuExample() {
  const { t, i18n } =
    useTranslation("common");

  return (
    <UserMenu
      name="Rama Masarweh"
      email="rama@example.com"
      dir={
        i18n.dir()
      }
      ariaLabel={
        t(
          "composite.userMenu",
        )
      }
      items={[
        {
          id:
            "profile",

          label:
            t(
              "composite.profile",
            ),

          icon: (
            <UserRound className="size-4" />
          ),
        },

        {
          id:
            "settings",

          label:
            t(
              "composite.settings",
            ),

          icon: (
            <Settings className="size-4" />
          ),
        },

        {
          id:
            "logout",

          label:
            t(
              "composite.signOut",
            ),

          icon: (
            <LogOut className="size-4" />
          ),

          separatorBefore:
            true,

          destructive:
            true,
        },
      ]}
    />
  );
}

export const Translated: Story = {
  render: () => (
    <UserMenuExample />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <UserMenuExample />
  ),
};