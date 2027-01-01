import type { Meta, StoryObj } from "@storybook/react-vite";
import { GanttChart } from "@glimmercn/react";

const meta: Meta<typeof GanttChart> = {
  title: "Products/Highcharts Gantt",
  component: GanttChart,
  args: {
    title: "Q1 Platform Launch Roadmap",
    width: 780,
    height: 360,
    todayMarker: "2026-01-12",
    tasks: [
      { id: "phase-eng", name: "Core Engineering", start: "2026-01-01", end: "2026-01-20", progress: 0.7 },
      { id: "api", name: "Primitives & Digest API", start: "2026-01-01", end: "2026-01-08", progress: 1, parentId: "phase-eng" },
      { id: "ui", name: "React Chart Components", start: "2026-01-07", end: "2026-01-16", progress: 0.65, parentId: "phase-eng", dependency: "api" },
      { id: "qa", name: "Accessibility & Visual QA", start: "2026-01-15", end: "2026-01-22", progress: 0.3, dependency: "ui" },
      { id: "ga", name: "General Availability", start: "2026-01-23", end: "2026-01-23", milestone: true, dependency: "qa" }
    ]
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof GanttChart>;

export const RoadmapWithDependencies: Story = {};
