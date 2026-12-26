import type { AddonRenderer } from "../types";

export const cloudflareWorkersAiRenderer: AddonRenderer = {
  bindings() {
    return ["AI: Cloudflare.Workers.AI(),"];
  },
  appDeps() {
    return ["ai", "agents", "@ai-sdk/provider"];
  },
  exampleTemplatePrefix: "addons/cloudflare-workers-ai",
};
