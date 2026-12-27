import { defineConfig } from "vite";
export default defineConfig(async ({ mode }) => ({
  esbuild: { jsx: "automatic" as const },
  server: {
    proxy:
      mode !== "mock" && process.env.GATEWAY
        ? { "/api": process.env.GATEWAY }
        : undefined,
  },
  plugins: mode === "mock" ? [(await import("./mock/server")).mock()] : [],
}));
