import { z } from "zod";

// Zod compiles schemas with `new Function` unless told not to, and the
// renderer's Content-Security-Policy forbids `eval` (MASTERPLAN 4.1, ADR 0005).
// Every module takes `z` from here, never from "zod", so this always runs
// first. See https://zod.dev/compile ("Content Security Policy").
z.config({ jitless: true });

export { z };
