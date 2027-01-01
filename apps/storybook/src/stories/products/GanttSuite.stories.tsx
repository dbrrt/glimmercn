import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { GanttChart } from "@glimmercn/react";
import type { GanttTaskInput } from "@glimmercn/primitives";

const meta: Meta<typeof GanttChart> = {
  title: "Products/Highcharts Gantt",
  component: GanttChart,
  args: {
    title: "Q1 Platform Launch Roadmap",
    width: 780,
    height: 360,
    todayMarker: "2026-01-12",
    tasks: [
      { id: "phase-eng", name: "Core Engineering", start: "2026-01-01", end: "2026-01-20", progress: 0.7, resource: "Platform" },
      { id: "api", name: "Primitives & Digest API", start: "2026-01-01", end: "2026-01-08", progress: 1, parentId: "phase-eng", resource: "Platform" },
      { id: "ui", name: "React Chart Components", start: "2026-01-07", end: "2026-01-16", progress: 0.65, parentId: "phase-eng", dependency: "api", resource: "Frontend" },
      { id: "qa", name: "Accessibility & Visual QA", start: "2026-01-15", end: "2026-01-22", progress: 0.3, dependency: "ui", resource: "QA" },
      { id: "ga", name: "General Availability", start: "2026-01-23", end: "2026-01-23", milestone: true, dependency: "qa", resource: "Release" }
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

export const ResourceViewMultipleTasksPerRow: Story = {
  render: (args) => (
    <GanttChart
      title="Resource Allocation View (Multiple Tasks per Row)"
      viewMode="resource"
      showNavigator
      todayMarker="2026-01-12"
      width={args.width}
      height={args.height}
      theme={args.theme}
      tasks={[
        { id: "p1", name: "Schema API", start: "2026-01-01", end: "2026-01-07", progress: 1, resource: "Platform Squad" },
        { id: "p2", name: "Auth & Audit", start: "2026-01-09", end: "2026-01-17", progress: 0.6, resource: "Platform Squad" },
        { id: "f1", name: "Map Suite", start: "2026-01-02", end: "2026-01-10", progress: 0.9, resource: "UI Squad" },
        { id: "f2", name: "Gantt Drag & Nav", start: "2026-01-12", end: "2026-01-21", progress: 0.45, resource: "UI Squad" },
        { id: "q1", name: "Regression Suite", start: "2026-01-06", end: "2026-01-14", progress: 0.75, resource: "QA Squad" },
        { id: "q2", name: "Release Signoff", start: "2026-01-16", end: "2026-01-22", progress: 0.2, resource: "QA Squad" }
      ]}
    />
  )
};

export const InteractiveDragResizeAndNavigator: Story = {
  render: (args) => {
    const [tasks, setTasks] = useState<readonly GanttTaskInput[]>([
      { id: "d1", name: "Discovery", start: "2026-01-02", end: "2026-01-08", progress: 1, resource: "Design" },
      { id: "d2", name: "Prototyping", start: "2026-01-07", end: "2026-01-15", progress: 0.7, resource: "Design", dependency: "d1" },
      { id: "d3", name: "Implementation", start: "2026-01-14", end: "2026-01-26", progress: 0.4, resource: "Engineering", dependency: "d2" },
      { id: "d4", name: "Launch Review", start: "2026-01-27", end: "2026-02-02", progress: 0.15, resource: "QA", dependency: "d3" }
    ]);
    const [lastEdit, setLastEdit] = useState<string>("Drag a bar or edge handle to reschedule");
    return (
      <div>
        <div style={{ fontSize: 12, marginBottom: 6, opacity: 0.8 }}>{lastEdit}</div>
        <GanttChart
          title="Interactive Drag-to-Move / Resize & Navigator"
          tasks={tasks}
          showNavigator
          editable
          width={args.width}
          height={args.height}
          theme={args.theme}
          onTaskChange={(updated, all) => {
            setTasks(all);
            setLastEdit(`Updated "${updated.name}": ${updated.start} → ${updated.end}`);
          }}
        />
      </div>
    );
  }
};
