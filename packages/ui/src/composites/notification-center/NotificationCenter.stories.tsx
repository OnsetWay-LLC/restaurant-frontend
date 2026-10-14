import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  CalendarCheck,
  CalendarClock,
  CircleCheck,
  ReceiptText,
  TriangleAlert,
} from "lucide-react";

import {
  RowActionsMenu,
} from "../row-actions";

import {
  NotificationBell,
} from "./NotificationBell";

import {
  NotificationGroup,
  NotificationItem,
  NotificationTag,
} from "./NotificationItem";

const meta = {
  title: "Composites/NotificationCenter",
  component: NotificationItem,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    title: "Leave request waiting for you",
    time: "10:24",
    icon: <CalendarClock />,
  },
} satisfies Meta<typeof NotificationItem>;

export default meta;

type Story = StoryObj<typeof meta>;

const menu = (
  <RowActionsMenu
    label="Actions"
    items={[
      { id: "read", label: "Mark as read", onSelect: () => undefined },
      { id: "archive", label: "Remove", onSelect: () => undefined, destructive: true, separatorBefore: true },
    ]}
  />
);

export const Bell: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <NotificationBell
        count={0}
        label="Notifications"
      />
      <NotificationBell
        count={5}
        label="Notifications, 5 unread"
      />
      <NotificationBell
        count={128}
        label="Notifications, 128 unread"
        ringing
      />
    </div>
  ),
};

export const List: Story = {
  render: () => (
    <div className="max-w-xl space-y-4">
      <NotificationGroup
        title="Today"
        count={2}
      >
        <li>
          <NotificationItem
            unread
            unreadLabel="Unread"
            icon={<CalendarClock />}
            tone="warning"
            title="2 leave requests waiting for you"
            description="Sara Nabil · Annual leave · 20–22 Oct · Khalda"
            time="10:24"
            tags={<NotificationTag tone="warning">Waiting for you</NotificationTag>}
            onOpen={() => undefined}
            menu={menu}
          />
        </li>
        <li>
          <NotificationItem
            unread
            unreadLabel="Unread"
            icon={<TriangleAlert />}
            tone="danger"
            title="Some nets are below zero"
            description="October 2026 payroll · 2 employees"
            time="09:12"
            tags={<NotificationTag tone="danger">Important</NotificationTag>}
            onOpen={() => undefined}
            menu={menu}
          />
        </li>
      </NotificationGroup>
      <NotificationGroup
        title="Yesterday"
        count={2}
      >
        <li>
          <NotificationItem
            icon={<CalendarCheck />}
            tone="success"
            title="Your leave was approved"
            description="Annual leave · 20–22 Oct · 3 days"
            time="Yesterday, 17:32"
            tags={<NotificationTag>Read</NotificationTag>}
            onOpen={() => undefined}
            menu={menu}
          />
        </li>
        <li>
          <NotificationItem
            muted
            icon={<ReceiptText />}
            tone="info"
            title="Leave request waiting for you"
            description="Omar Haddad · Sick leave · 18 Oct"
            time="Yesterday, 12:08"
            tags={
              <NotificationTag
                tone="success"
                icon={<CircleCheck />}
              >
                Done
              </NotificationTag>
            }
            onOpen={() => undefined}
            menu={menu}
          />
        </li>
      </NotificationGroup>
    </div>
  ),
};

export const RTLArabic: Story = {
  render: () => (
    <div
      dir="rtl"
      className="max-w-xl"
    >
      <NotificationGroup
        title="اليوم"
        count={1}
      >
        <li>
          <NotificationItem
            unread
            unreadLabel="غير مقروء"
            icon={<CalendarClock />}
            tone="warning"
            title="طلبا إجازة بانتظار موافقتك"
            description="سارة نبيل · إجازة سنوية · 20–22 أكتوبر · خلدا"
            time="10:24"
            tags={<NotificationTag tone="warning">بانتظارك</NotificationTag>}
            onOpen={() => undefined}
            menu={
              <RowActionsMenu
                dir="rtl"
                label="إجراءات"
                items={[{ id: "read", label: "تعليم كمقروء", onSelect: () => undefined }]}
              />
            }
          />
        </li>
      </NotificationGroup>
    </div>
  ),
};
