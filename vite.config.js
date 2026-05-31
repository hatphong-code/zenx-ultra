import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react({ jsxRuntime: "automatic" })],
  base: "/",
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.js"],
  },
});