import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { omneoDevEnvironment } from "./plugins/omneo-dev-environment";
import { NGROK_ALLOWED_HOSTS } from "./plugins/utils/ngrok-tunnel";

export default defineConfig({
  plugins: [
    tailwindcss(), 
    reactRouter(), 
    tsconfigPaths(), 
    // Combined plugin that handles both ngrok tunnel and omneo management
    omneoDevEnvironment()
  ],
  server: {
    // localhost and the ngrok tunnel only. `true` would accept any Host header.
    allowedHosts: NGROK_ALLOWED_HOSTS
  }
});
