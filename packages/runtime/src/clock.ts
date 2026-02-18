import { Effect } from './effect.js';

/**
 * Clock effect service
 * Provides effectful time operations
 */
export const Clock = {
  /**
   * Get the current timestamp in milliseconds
   */
  now(): Effect<number> {
    return Effect.sync(() => Date.now());
  },

  /**
   * Get the current Date
   */
  currentDate(): Effect<Date> {
    return Effect.sync(() => new Date());
  },

  /**
   * Get a high-resolution timestamp (for performance measurement)
   */
  hrTime(): Effect<number> {
    return Effect.sync(() => {
      if (typeof performance !== 'undefined') {
        return performance.now();
      }
      // Node.js fallback
      const [seconds, nanoseconds] = process.hrtime();
      return seconds * 1000 + nanoseconds / 1000000;
    });
  },

  /**
   * Sleep for a specified duration
   */
  sleep(ms: number): Effect<void> {
    return Effect.fromPromise(
      () => new Promise((resolve) => setTimeout(resolve, ms)),
      () => undefined as never
    );
  },

  /**
   * Delay the execution of an effect
   */
  delay<A, E, R>(effect: Effect<A, E, R>, ms: number): Effect<A, E, R> {
    return Clock.sleep(ms).flatMap(() => effect);
  },

  /**
   * Timeout an effect
   */
  timeout<A, E, R>(
    effect: Effect<A, E, R>,
    ms: number
  ): Effect<A | undefined, E, R> {
    return Effect.fromPromise<A | undefined, E>(
      async () => {
        let timeoutId: ReturnType<typeof setTimeout>;
        let resolved = false;

        const timeoutPromise = new Promise<undefined>((resolve) => {
          timeoutId = setTimeout(() => {
            if (!resolved) {
              resolved = true;
              resolve(undefined);
            }
          }, ms);
        });

        const effectPromise = effect.runOrThrow().then((value) => {
          resolved = true;
          clearTimeout(timeoutId);
          return value;
        });

        return Promise.race([effectPromise, timeoutPromise]);
      },
      (e) => e as E
    );
  },

  /**
   * Retry an effect with a delay between attempts
   */
  retry<A, E, R>(
    effect: Effect<A, E, R>,
    attempts: number,
    delayMs: number
  ): Effect<A, E, R> {
    return Effect.gen(function* () {
      let lastError: E | undefined;

      for (let i = 0; i < attempts; i++) {
        const result = yield* effect.catchAll((e) => {
          lastError = e;
          return Effect.succeed(undefined as A | undefined);
        });

        if (result !== undefined) {
          return result;
        }

        if (i < attempts - 1) {
          yield* Clock.sleep(delayMs);
        }
      }

      // TypeScript has trouble with never type in generators
      throw lastError;
    }) as Effect<A, E, R>;
  },

  /**
   * Retry with exponential backoff
   */
  retryWithBackoff<A, E, R>(
    effect: Effect<A, E, R>,
    options: {
      maxAttempts: number;
      initialDelay: number;
      maxDelay?: number;
      factor?: number;
    }
  ): Effect<A, E, R> {
    const { maxAttempts, initialDelay, maxDelay = Infinity, factor = 2 } = options;

    return Effect.gen(function* () {
      let lastError: E | undefined;
      let delay = initialDelay;

      for (let i = 0; i < maxAttempts; i++) {
        const result = yield* effect.catchAll((e) => {
          lastError = e;
          return Effect.succeed(undefined as A | undefined);
        });

        if (result !== undefined) {
          return result;
        }

        if (i < maxAttempts - 1) {
          yield* Clock.sleep(delay);
          delay = Math.min(delay * factor, maxDelay);
        }
      }

      // TypeScript has trouble with never type in generators
      throw lastError;
    }) as Effect<A, E, R>;
  },

  /**
   * Measure the execution time of an effect
   */
  timed<A, E, R>(
    effect: Effect<A, E, R>
  ): Effect<{ value: A; duration: number }, E, R> {
    return Effect.gen(function* () {
      const start = yield* Clock.hrTime();
      const value = yield* effect;
      const end = yield* Clock.hrTime();
      return { value, duration: end - start };
    }) as Effect<{ value: A; duration: number }, E, R>;
  },

  /**
   * Run an effect repeatedly with a fixed interval
   */
  repeat<A, E, R>(
    effect: Effect<A, E, R>,
    intervalMs: number,
    count?: number
  ): Effect<A[], E, R> {
    return Effect.gen(function* () {
      const results: A[] = [];
      let iterations = 0;

      while (count === undefined || iterations < count) {
        const value = yield* effect;
        results.push(value);
        iterations++;

        if (count === undefined || iterations < count) {
          yield* Clock.sleep(intervalMs);
        }
      }

      return results;
    }) as Effect<A[], E, R>;
  },

  /**
   * Create a debounced effect that only executes after a delay
   */
  debounce<A, E, R>(
    effect: Effect<A, E, R>,
    ms: number
  ): Effect<A, E, R> {
    return Clock.sleep(ms).flatMap(() => effect);
  },

  /**
   * Get the current timezone offset in minutes
   */
  timezoneOffset(): Effect<number> {
    return Effect.sync(() => new Date().getTimezoneOffset());
  },

  /**
   * Format a date to ISO string
   */
  formatIso(date: Date): Effect<string> {
    return Effect.sync(() => date.toISOString());
  },

  /**
   * Parse an ISO date string
   */
  parseIso(isoString: string): Effect<Date, Error> {
    return Effect.sync(() => {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) {
        throw new Error(`Invalid date string: ${isoString}`);
      }
      return date;
    }).catchAll((e) => Effect.fail(e as Error));
  },
};
