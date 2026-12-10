/** The current time, injected so tests and the seed control it. */
export interface IClock {
  now: () => Date;
}

/** The real clock. */
export const SYSTEM_CLOCK: IClock = Object.freeze({
  now: (): Date => new Date(),
});
