import { Files } from "@cloudflare/sandbox";
import { DurableObject } from "cloudflare:workers";

import { ENV } from "../env.server";

export class Sandbox extends DurableObject<Env> {
  async writeFile(path: string, content: string) {
    const container = this.ctx.container;
    if (!container) {
      throw new Error("The container binding is not configured");
    }
    if (!container.running) {
      container.start({ image: container.images.sandbox, enableInternet: false });
    }
    const files = new Files(container);
    await files.writeFile(path, content);
  }
}

export function getAppSandbox(id = "default") {
  return ENV.SANDBOX.getByName(id);
}
