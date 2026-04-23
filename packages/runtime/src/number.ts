/**
 * Result type for Number.parseInt
 * Matches the stdlib Result<T, E> structure
 */
type Ok<T> = { readonly _tag: 'Ok'; readonly value: T };
type Err<E> = { readonly _tag: 'Err'; readonly error: E };
type Result<T, E> = Ok<T> | Err<E>;

const ok = <T>(value: T): Result<T, never> => ({ _tag: 'Ok', value });
const err = <E>(error: E): Result<never, E> => ({ _tag: 'Err', error });

/**
 * Number utilities for Truescript
 */
export const Number = {
  /**
   * Parse a string as an integer
   * @param value - String to parse
   * @param radix - Optional base (2-36), defaults to 10
   * @returns Result<number, string> - Ok with parsed integer, or Err with error message
   */
  parseInt(value: string, radix: number = 10): Result<number, string> {
    const trimmed = value.trim();
    if (trimmed === '') {
      return err('Empty string');
    }
    const result = globalThis.parseInt(trimmed, radix);
    if (globalThis.isNaN(result)) {
      return err(`Invalid integer: "${value}"`);
    }
    return ok(result);
  },
};
