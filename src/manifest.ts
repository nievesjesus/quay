import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
  manifest_version: 3,
  name: "Quay",
  version: "0.1.0",
  description: "Your AI sidekick in the browser. Ask about any page, let it browse for you, and keep each task in its own tidy tab group.",
  minimum_chrome_version: "116",
  action: {
    default_title: "Open Quay",
  },
  background: {
    service_worker: "src/background/index.ts",
    type: "module",
  },
  side_panel: {
    default_path: "src/sidepanel/index.html",
  },
  permissions: [
    "sidePanel",
    "storage",
    "tabs",
    "tabGroups",
    "scripting",
    "activeTab",
    "alarms",
    "notifications",
  ],
  host_permissions: [
    "<all_urls>",
    "http://localhost/*",
    "http://127.0.0.1/*",
  ],
});
