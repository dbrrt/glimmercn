import path from "node:path";
import { fileURLToPath } from "node:url";
import type { StorybookConfig } from "@storybook/react-vite";
import remarkGfm from "remark-gfm";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(dirname, "../../..");

const config: StorybookConfig = {
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(ts|tsx)"],
  addons: [
    {
      name: "@storybook/addon-docs",
      options: {
        // MDX does not support GitHub-flavored Markdown (tables etc.) without this plugin
        mdxPluginOptions: {
          mdxCompileOptions: {
            remarkPlugins: [remarkGfm]
          }
        }
      }
    },
    "@storybook/addon-a11y"
  ],
  framework: {
    name: "@storybook/react-vite",
    options: {}
  },
  docs: {
    defaultName: "Documentation"
  },
  viteFinal: async (viteConfig) => {
    const existingAliases = Array.isArray(viteConfig.resolve?.alias)
      ? viteConfig.resolve.alias
      : viteConfig.resolve?.alias
        ? Object.entries(viteConfig.resolve.alias).map(([find, replacement]) => ({
            find,
            replacement
          }))
        : [];

    return {
      ...viteConfig,
      // Relative base ensures static Storybook works cleanly on GitHub Pages subpaths (https://<user>.github.io/<repo>/)
      base: process.env.STORYBOOK_BASE_PATH ?? "./",
      resolve: {
        ...viteConfig.resolve,
        alias: [
          {
            find: /^@glimmercn\/primitives\/(.*)$/,
            replacement: path.resolve(repoRoot, "packages/primitives/src/$1/index.ts")
          },
          {
            find: "@glimmercn/primitives",
            replacement: path.resolve(repoRoot, "packages/primitives/src/index.ts")
          },
          {
            find: "@glimmercn/digest/fixtures",
            replacement: path.resolve(repoRoot, "packages/digest/src/fixtures.ts")
          },
          {
            find: "@glimmercn/digest",
            replacement: path.resolve(repoRoot, "packages/digest/src/index.ts")
          },
          {
            find: "@glimmercn/react",
            replacement: path.resolve(repoRoot, "packages/react/src/index.ts")
          },
          {
            find: "@glimmercn/cli",
            replacement: path.resolve(repoRoot, "packages/cli/src/index.ts")
          },
          ...existingAliases
        ]
      }
    };
  }
};

export default config;
