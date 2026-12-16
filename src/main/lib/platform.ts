import { PLATFORMS } from "../../shared/schemas/app.ts";

import type { Platform } from "../features/app/service.ts";

/**
 * The platform Spendfold runs on: Windows, macOS or Linux.
 *
 * @throws Error on any other platform, which no build targets.
 */
export function currentPlatform(platform: string = process.platform): Platform {
  const known = PLATFORMS.find((name) => name === platform);
  if (known === undefined) {
    throw new Error(`Unsupported platform: ${platform}`);
  }
  return known;
}
