import { defineConfig, mergeConfig } from "vitest/config";
import unit from "./vitest.config";
export default mergeConfig(
  unit,
  defineConfig({
    test: {
      include: ["tests/integration/**/*.test.ts"],
      exclude: ["tests/unit/**"],
      setupFiles: ["./tests/support/test-env.ts"],
      // The suites share the hosted Supabase database (docs/DECISIONS.md, 2026-12-04): one file at a
      // time keeps within the pooler's connection limit, and each query crosses the network.
      fileParallelism: false,
      testTimeout: 240000,
      hookTimeout: 240000,
    },
  }),
);
