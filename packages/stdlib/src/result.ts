/**
 * Result<T, E> - Represents success or failure
 *
 * Similar to Either but with named variants for clarity.
 */

export type Result<T, E> = Ok<T> | Err<E>;

export interface Ok<T> {
  readonly _tag: 'Ok';
  readonly value: T;
}

export interface Err<E> {
  readonly _tag: 'Err';
  readonly error: E;
}

/**
 * Create an Ok result
 */
export function ok<T>(value: T): Result<T, never> {
  return { _tag: 'Ok', value };
}

/**
 * Create an Err result
 */
export function err<E>(error: E): Result<never, E> {
  return { _tag: 'Err', error };
}

/**
 * Check if result is Ok
 */
export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result._tag === 'Ok';
}

/**
 * Check if result is Err
 */
export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return result._tag === 'Err';
}

/**
 * Map over the success value
 */
export function map<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  if (isErr(result)) return result;
  return ok(fn(result.value));
}

/**
 * Map over the error value
 */
export function mapErr<T, E, E2>(
  result: Result<T, E>,
  fn: (error: E) => E2
): Result<T, E2> {
  if (isOk(result)) return result;
  return err(fn(result.error));
}

/**
 * FlatMap over the success value
 */
export function flatMap<T, U, E, E2>(
  result: Result<T, E>,
  fn: (value: T) => Result<U, E2>
): Result<U, E | E2> {
  if (isErr(result)) return result;
  return fn(result.value);
}

/**
 * Alias for flatMap
 */
export const chain = flatMap;

/**
 * Get the success value or a default
 */
export function getOrElse<T, E>(result: Result<T, E>, defaultValue: T): T {
  if (isErr(result)) return defaultValue;
  return result.value;
}

/**
 * Get the success value or compute from error
 */
export function getOrElseW<T, E, U>(
  result: Result<T, E>,
  onErr: (error: E) => U
): T | U {
  if (isErr(result)) return onErr(result.error);
  return result.value;
}

/**
 * Get the success value or throw
 */
export function getOrThrow<T, E>(result: Result<T, E>): T {
  if (isErr(result)) {
    throw result.error;
  }
  return result.value;
}

/**
 * Get the success value or undefined
 */
export function toUndefined<T, E>(result: Result<T, E>): T | undefined {
  if (isErr(result)) return undefined;
  return result.value;
}

/**
 * Fold/match over a result
 */
export function fold<T, E, U>(
  result: Result<T, E>,
  onErr: (error: E) => U,
  onOk: (value: T) => U
): U {
  if (isErr(result)) return onErr(result.error);
  return onOk(result.value);
}

/**
 * Alias for fold
 */
export const match = fold;

/**
 * Combine two results
 */
export function zip<T, U, E>(
  a: Result<T, E>,
  b: Result<U, E>
): Result<[T, U], E> {
  if (isErr(a)) return a;
  if (isErr(b)) return b;
  return ok([a.value, b.value]);
}

/**
 * Combine with a function
 */
export function zipWith<T, U, R, E>(
  a: Result<T, E>,
  b: Result<U, E>,
  fn: (t: T, u: U) => R
): Result<R, E> {
  if (isErr(a)) return a;
  if (isErr(b)) return b;
  return ok(fn(a.value, b.value));
}

/**
 * Apply a function wrapped in Result
 */
export function ap<T, U, E>(
  resultFn: Result<(value: T) => U, E>,
  result: Result<T, E>
): Result<U, E> {
  if (isErr(resultFn)) return resultFn;
  if (isErr(result)) return result;
  return ok(resultFn.value(result.value));
}

/**
 * Sequence an array of results
 */
export function all<T, E>(results: readonly Result<T, E>[]): Result<T[], E> {
  const values: T[] = [];
  for (const result of results) {
    if (isErr(result)) return result;
    values.push(result.value);
  }
  return ok(values);
}

/**
 * Find the first Ok result
 */
export function firstOk<T, E>(...results: Result<T, E>[]): Result<T, E[]> {
  const errors: E[] = [];
  for (const result of results) {
    if (isOk(result)) return result;
    errors.push(result.error);
  }
  return err(errors);
}

/**
 * Tap into the success value without changing it
 */
export function tap<T, E>(result: Result<T, E>, fn: (value: T) => void): Result<T, E> {
  if (isOk(result)) {
    fn(result.value);
  }
  return result;
}

/**
 * Tap into the error without changing it
 */
export function tapErr<T, E>(result: Result<T, E>, fn: (error: E) => void): Result<T, E> {
  if (isErr(result)) {
    fn(result.error);
  }
  return result;
}

/**
 * Try to execute a function
 */
export function tryCatch<T, E = unknown>(
  fn: () => T,
  onError?: (e: unknown) => E
): Result<T, E> {
  try {
    return ok(fn());
  } catch (e) {
    return err((onError ? onError(e) : e) as E);
  }
}

/**
 * Try to execute an async function
 */
export async function tryCatchAsync<T, E = unknown>(
  fn: () => Promise<T>,
  onError?: (e: unknown) => E
): Promise<Result<T, E>> {
  try {
    const value = await fn();
    return ok(value);
  } catch (e) {
    return err((onError ? onError(e) : e) as E);
  }
}

/**
 * Traverse an array with a Result-returning function
 */
export function traverse<T, U, E>(
  items: readonly T[],
  fn: (item: T) => Result<U, E>
): Result<U[], E> {
  const results: U[] = [];
  for (const item of items) {
    const result = fn(item);
    if (isErr(result)) return result;
    results.push(result.value);
  }
  return ok(results);
}

/**
 * Recover from an error
 */
export function recover<T, E, E2>(
  result: Result<T, E>,
  fn: (error: E) => Result<T, E2>
): Result<T, E2> {
  if (isOk(result)) return result;
  return fn(result.error);
}

/**
 * Swap Ok and Err
 */
export function swap<T, E>(result: Result<T, E>): Result<E, T> {
  if (isOk(result)) return err(result.value);
  return ok(result.error);
}

/**
 * Filter the success value
 */
export function filter<T, E>(
  result: Result<T, E>,
  predicate: (value: T) => boolean,
  onFalse: (value: T) => E
): Result<T, E> {
  if (isErr(result)) return result;
  if (predicate(result.value)) return result;
  return err(onFalse(result.value));
}

/**
 * Compare results
 */
export function equals<T, E>(
  a: Result<T, E>,
  b: Result<T, E>,
  eqValue: (a: T, b: T) => boolean = (x, y) => x === y,
  eqError: (a: E, b: E) => boolean = (x, y) => x === y
): boolean {
  if (isOk(a) && isOk(b)) return eqValue(a.value, b.value);
  if (isErr(a) && isErr(b)) return eqError(a.error, b.error);
  return false;
}

/**
 * Convert to Option (discards error)
 */
export function toOption<T, E>(result: Result<T, E>): import('./option.js').Option<T> {
  if (isErr(result)) return { _tag: 'None' };
  return { _tag: 'Some', value: result.value };
}

/**
 * Convert from Option
 */
export function fromOption<T, E>(
  option: import('./option.js').Option<T>,
  onNone: () => E
): Result<T, E> {
  if (option._tag === 'None') return err(onNone());
  return ok(option.value);
}
