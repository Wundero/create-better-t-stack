import type { AddonRenderer } from "../types";

export const cloudflareStreamRenderer: AddonRenderer = {
  resources(writer) {
    writer.writeLine(
      'export const streamLiveInput = Cloudflare.Stream.LiveInput("stream-live-input");',
    );
    writer.writeLine(
      "export const streamLiveInputId = streamLiveInput.pipe(Effect.map((input) => input.liveInputId));",
    );
  },
  bindings() {
    return ["STREAM: Cloudflare.Stream.Stream(),"];
  },
  env() {
    return ["STREAM_LIVE_INPUT_ID: streamLiveInputId,"];
  },
  exampleTemplatePrefix: "addons/cloudflare-stream",
};
