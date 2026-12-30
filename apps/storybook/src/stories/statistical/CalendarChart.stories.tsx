import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarChart } from "@glimmercn/react";

const RELEASE_ACTIVITY = Array.from({ length: 182 }, (_, idx) => {
  const dt = new Date(Date.UTC(2026, 0, 4 + idx));
  const dow = dt.getUTCDay();
  const isWeekend = dow === 0 || dow === 6;
  const commits = isWeekend
    ? idx % 4 === 0
      ? 4
      : 0
    : 5 + ((idx * 11 + 7) % 23);
  return {
    date: dt.toISOString().slice(0, 10),
    commits
  };
});

const meta: Meta<typeof CalendarChart> = {
  title: "Statistical & Financial/CalendarChart",
  component: CalendarChart,
  args: {
    title: "Engineering Commits & Production Releases (26 Weeks)",
    data: RELEASE_ACTIVITY,
    dateField: "date",
    valueField: "commits",
    format: "integer",
    width: 760,
    height: 205
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    color: { control: "color" }
  }
};

export default meta;
type Story = StoryObj<typeof CalendarChart>;

export const HalfYearActivityMatrix: Story = {};
