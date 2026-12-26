import { createAI } from "agents/models/ai-sdk";
import { generateText } from "ai";

import { ENV } from "../env.server";

export function askWorkersAI(prompt: string) {
  const ai = createAI({ binding: ENV.AI });
  return generateText({ model: ai("@cf/meta/llama-3.1-8b-instruct"), prompt });
}
