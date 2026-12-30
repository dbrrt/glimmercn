import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FacetGrid, Grid, LineChart, LineSeries, Tooltip, XAxis, YAxis } from "@glimmercn/react";

const FACETED_REGIONAL_SERIES = [
  { region: "North America", q: "Q1", arr: 410 },
  { region: "North America", q: "Q2", arr: 465 },
  { region: "North America", q: "Q3", arr: 520 },
  { region: "North America", q: "Q4", arr: 585 },
  { region: "Europe", q: "Q1", arr: 280 },
  { region: "Europe", q: "Q2", arr: 315 },
  { region: "Europe", q: "Q3", arr: 352 },
  { region: "Europe", q: "Q4", arr: 392 },
  { region: "APAC", q: "Q1", arr: 195 },
  { region: "APAC", q: "Q2", arr: 238 },
  { region: "APAC", q: "Q3", arr: 284 },
  { region: "APAC", q: "Q4", arr: 334 }
];

const meta: Meta<typeof FacetGrid> = {
  title: "Micro & Multi-Chart/FacetGrid",
  component: FacetGrid,
  args: {
    columns: 3,
    panelHeight: 230
  }
};

export default meta;
type Story = StoryObj<typeof FacetGrid>;

export const RegionalSmallMultiples: Story = {
  render: (args, context) => {
    const activeTheme = (context.globals.glimmerTheme as "light" | "dark" | "high-contrast" | "cvd-safe") ?? "light";
    return (
      <FacetGrid
        data={FACETED_REGIONAL_SERIES}
        facetField="region"
        columns={args.columns}
        panelHeight={args.panelHeight}
        renderPanel={(region, rows) => (
          <LineChart data={rows} title={`${region} ($K)`} height={args.panelHeight ?? 230} theme={activeTheme}>
            <Grid />
            <XAxis field="q" />
            <YAxis format="number" />
            <LineSeries field="arr" label="ARR ($K)" curve="monotoneX" showDots />
            <Tooltip />
          </LineChart>
        )}
      />
    );
  }
};
