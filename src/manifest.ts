import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
  manifest_version: 3,
  name: "Quay",
  version: "0.2.0",
  description: "Chat with the current page or let it browse for you. Bring your own key — OpenAI, Anthropic, Gemini — or go local with Ollama.",
  minimum_chrome_version: "116",
  icons: {
    "16": "assets/icons/icon-16.png",
    "32": "assets/icons/icon-32.png",
    "48": "assets/icons/icon-48.png",
    "128": "assets/icons/icon-128.png",
  },
  action: {
    default_title: "Open Quay",
    default_icon: {
      "16": "assets/icons/icon-16.png",
      "32": "assets/icons/icon-32.png",
      "48": "assets/icons/icon-48.png",
      "128": "assets/icons/icon-128.png",
    },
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
    "contextMenus",
  ],
  host_permissions: [
    "<all_urls>",
    "http://localhost/*",
    "http://127.0.0.1/*",
  ],
});
