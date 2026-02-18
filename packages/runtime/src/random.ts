import { Effect } from './effect.js';

/**
 * Random effect service
 * Provides effectful random number generation
 */
export const Random = {
  /**
   * Generate a random number between 0 (inclusive) and 1 (exclusive)
   */
  next(): Effect<number> {
    return Effect.sync(() => Math.random());
  },

  /**
   * Generate a random integer between min (inclusive) and max (exclusive)
   */
  nextInt(min: number, max: number): Effect<number> {
    return Effect.sync(() => {
      return Math.floor(Math.random() * (max - min)) + min;
    });
  },

  /**
   * Generate a random integer between 0 (inclusive) and max (exclusive)
   */
  nextIntBounded(max: number): Effect<number> {
    return Random.nextInt(0, max);
  },

  /**
   * Generate a random number in a range
   */
  nextRange(min: number, max: number): Effect<number> {
    return Effect.sync(() => {
      return Math.random() * (max - min) + min;
    });
  },

  /**
   * Generate a random boolean
   */
  nextBoolean(): Effect<boolean> {
    return Effect.sync(() => Math.random() < 0.5);
  },

  /**
   * Pick a random element from an array
   */
  pick<T>(items: readonly T[]): Effect<T | undefined> {
    return Effect.sync(() => {
      if (items.length === 0) return undefined;
      const index = Math.floor(Math.random() * items.length);
      return items[index];
    });
  },

  /**
   * Shuffle an array
   */
  shuffle<T>(items: readonly T[]): Effect<T[]> {
    return Effect.sync(() => {
      const result = [...items];
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j]!, result[i]!];
      }
      return result;
    });
  },

  /**
   * Generate a random string
   */
  nextString(length: number, charset?: string): Effect<string> {
    return Effect.sync(() => {
      const chars = charset ?? 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      let result = '';
      for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return result;
    });
  },

  /**
   * Generate a UUID v4
   */
  uuid(): Effect<string> {
    return Effect.sync(() => {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    });
  },

  /**
   * Generate random bytes
   */
  nextBytes(count: number): Effect<Uint8Array> {
    return Effect.sync(() => {
      const bytes = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
      return bytes;
    });
  },

  /**
   * Generate a random number with normal (Gaussian) distribution
   */
  nextGaussian(mean: number = 0, stdDev: number = 1): Effect<number> {
    return Effect.sync(() => {
      // Box-Muller transform
      const u1 = Math.random();
      const u2 = Math.random();
      const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      return z0 * stdDev + mean;
    });
  },
};
