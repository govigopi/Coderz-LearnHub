import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  server: {
    fs: {
      strict: true,
      allow: [fileURLToPath(new URL(".", import.meta.url)), fileURLToPath(new URL("../node_modules", import.meta.url))],
      deny: [".env", ".env.*", "**/.git/**", "**/.local/**", "**/server/**", "**/*.{crt,pem,key}"],
    },
  },
});
