import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";
if (existsSync(".env.test.local")) process.loadEnvFile(".env.test.local");
export default defineConfig({ test: { testTimeout: 15000 } });
