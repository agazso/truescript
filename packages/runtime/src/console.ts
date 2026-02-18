import { Effect } from './effect.js';

/**
 * Console effect service
 * Provides effectful console operations
 */
export const Console = {
  /**
   * Log a message to the console
   */
  log(...args: unknown[]): Effect<void> {
    return Effect.sync(() => {
      console.log(...args);
    });
  },

  /**
   * Log an error to the console
   */
  error(...args: unknown[]): Effect<void> {
    return Effect.sync(() => {
      console.error(...args);
    });
  },

  /**
   * Log a warning to the console
   */
  warn(...args: unknown[]): Effect<void> {
    return Effect.sync(() => {
      console.warn(...args);
    });
  },

  /**
   * Log info to the console
   */
  info(...args: unknown[]): Effect<void> {
    return Effect.sync(() => {
      console.info(...args);
    });
  },

  /**
   * Log debug info to the console
   */
  debug(...args: unknown[]): Effect<void> {
    return Effect.sync(() => {
      console.debug(...args);
    });
  },

  /**
   * Clear the console
   */
  clear(): Effect<void> {
    return Effect.sync(() => {
      console.clear();
    });
  },

  /**
   * Start a console group
   */
  group(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.group(label);
    });
  },

  /**
   * Start a collapsed console group
   */
  groupCollapsed(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.groupCollapsed(label);
    });
  },

  /**
   * End a console group
   */
  groupEnd(): Effect<void> {
    return Effect.sync(() => {
      console.groupEnd();
    });
  },

  /**
   * Start a timer
   */
  time(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.time(label);
    });
  },

  /**
   * End a timer and log the elapsed time
   */
  timeEnd(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.timeEnd(label);
    });
  },

  /**
   * Log the current timer value without stopping
   */
  timeLog(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.timeLog(label);
    });
  },

  /**
   * Count the number of times called with this label
   */
  count(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.count(label);
    });
  },

  /**
   * Reset the counter for this label
   */
  countReset(label?: string): Effect<void> {
    return Effect.sync(() => {
      console.countReset(label);
    });
  },

  /**
   * Display tabular data
   */
  table(data: unknown, columns?: readonly string[]): Effect<void> {
    return Effect.sync(() => {
      console.table(data, columns as string[] | undefined);
    });
  },

  /**
   * Assert a condition and log if false
   */
  assert(condition: boolean, message?: string, ...args: unknown[]): Effect<void> {
    return Effect.sync(() => {
      console.assert(condition, message, ...args);
    });
  },
};
