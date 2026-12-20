"use client";

// Client-side stack URL parsers. The parsers live with the hook so the Stack
// Builder can share one definition; this module keeps the client entry point
// importable from tests and components that only need the parsers.
export { stackParsers, stackQueryStatesOptions } from "./use-stack-url-state";
