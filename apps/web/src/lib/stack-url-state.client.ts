"use client";

// Compatibility entry point for the client-side URL state helpers.
//
// The Cloudflare Workers migration (#1312) moved these exports into
// `use-stack-url-state.ts` and deleted this module. The shadcn test still
// imports `stackParsers` from the historical path, so re-export the current
// implementation here instead of duplicating it.
export { stackParsers, stackQueryStatesOptions, useStackState } from "./use-stack-url-state";
