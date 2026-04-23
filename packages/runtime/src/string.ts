/**
 * String utilities for Truescript
 */

/**
 * String namespace with utility functions
 */
export const String = {
  /**
   * Convert a value to a string
   * @param value - Any value to convert
   * @returns The string representation of the value
   */
  from(value: unknown): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    return globalThis.String(value);
  },

  /**
   * Convert a value to a string, returning empty string for undefined/null
   * @param value - Any value to convert
   * @returns The string representation, or empty string for undefined/null
   */
  fromOrEmpty(value: unknown): string {
    if (value === null || value === undefined) return '';
    return globalThis.String(value);
  },
};
