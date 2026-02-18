/**
 * Option<T> - Represents an optional value
 *
 * In Truescript, we use `T | undefined` for optional values,
 * but Option provides a more functional API for working with them.
 */

export type Option<T> = Some<T> | None;

export interface Some<T> {
  readonly _tag: 'Some';
  readonly value: T;
}

export interface None {
  readonly _tag: 'None';
}

/**
 * Create a Some value
 */
export function some<T>(value: T): Option<T> {
  return { _tag: 'Some', value };
}

/**
 * Create a None value
 */
export const none: Option<never> = { _tag: 'None' };

/**
 * Check if option is Some
 */
export function isSome<T>(option: Option<T>): option is Some<T> {
  return option._tag === 'Some';
}

/**
 * Check if option is None
 */
export function isNone<T>(option: Option<T>): option is None {
  return option._tag === 'None';
}

/**
 * Create Option from nullable value
 */
export function fromNullable<T>(value: T | null | undefined): Option<T> {
  return value === null || value === undefined ? none : some(value);
}

/**
 * Create Option from predicate
 */
export function fromPredicate<T>(
  value: T,
  predicate: (value: T) => boolean
): Option<T> {
  return predicate(value) ? some(value) : none;
}

/**
 * Map over the value
 */
export function map<T, U>(option: Option<T>, fn: (value: T) => U): Option<U> {
  if (isNone(option)) return none;
  return some(fn(option.value));
}

/**
 * FlatMap over the value
 */
export function flatMap<T, U>(
  option: Option<T>,
  fn: (value: T) => Option<U>
): Option<U> {
  if (isNone(option)) return none;
  return fn(option.value);
}

/**
 * Alias for flatMap
 */
export const chain = flatMap;

/**
 * Filter the value
 */
export function filter<T>(
  option: Option<T>,
  predicate: (value: T) => boolean
): Option<T> {
  if (isNone(option)) return none;
  return predicate(option.value) ? option : none;
}

/**
 * Get the value or a default
 */
export function getOrElse<T>(option: Option<T>, defaultValue: T): T {
  if (isNone(option)) return defaultValue;
  return option.value;
}

/**
 * Get the value or compute a default
 */
export function getOrElseW<T, U>(option: Option<T>, onNone: () => U): T | U {
  if (isNone(option)) return onNone();
  return option.value;
}

/**
 * Get the value or undefined
 */
export function toUndefined<T>(option: Option<T>): T | undefined {
  if (isNone(option)) return undefined;
  return option.value;
}

/**
 * Get the value or null
 */
export function toNullable<T>(option: Option<T>): T | null {
  if (isNone(option)) return null;
  return option.value;
}

/**
 * Fold/match over an option
 */
export function fold<T, U>(
  option: Option<T>,
  onNone: () => U,
  onSome: (value: T) => U
): U {
  if (isNone(option)) return onNone();
  return onSome(option.value);
}

/**
 * Alias for fold
 */
export const match = fold;

/**
 * Combine two options
 */
export function zip<T, U>(a: Option<T>, b: Option<U>): Option<[T, U]> {
  if (isNone(a) || isNone(b)) return none;
  return some([a.value, b.value]);
}

/**
 * Combine with a function
 */
export function zipWith<T, U, R>(
  a: Option<T>,
  b: Option<U>,
  fn: (t: T, u: U) => R
): Option<R> {
  if (isNone(a) || isNone(b)) return none;
  return some(fn(a.value, b.value));
}

/**
 * Apply a function wrapped in Option
 */
export function ap<T, U>(
  optionFn: Option<(value: T) => U>,
  option: Option<T>
): Option<U> {
  if (isNone(optionFn) || isNone(option)) return none;
  return some(optionFn.value(option.value));
}

/**
 * Sequence an array of options
 */
export function all<T>(options: readonly Option<T>[]): Option<T[]> {
  const results: T[] = [];
  for (const option of options) {
    if (isNone(option)) return none;
    results.push(option.value);
  }
  return some(results);
}

/**
 * Find the first Some
 */
export function firstSome<T>(...options: Option<T>[]): Option<T> {
  for (const option of options) {
    if (isSome(option)) return option;
  }
  return none;
}

/**
 * Tap into the value without changing it
 */
export function tap<T>(option: Option<T>, fn: (value: T) => void): Option<T> {
  if (isSome(option)) {
    fn(option.value);
  }
  return option;
}

/**
 * Execute effect if None
 */
export function tapNone<T>(option: Option<T>, fn: () => void): Option<T> {
  if (isNone(option)) {
    fn();
  }
  return option;
}

/**
 * Compare options
 */
export function equals<T>(
  a: Option<T>,
  b: Option<T>,
  eq: (a: T, b: T) => boolean = (x, y) => x === y
): boolean {
  if (isNone(a) && isNone(b)) return true;
  if (isSome(a) && isSome(b)) return eq(a.value, b.value);
  return false;
}

/**
 * Try to execute a function
 */
export function tryCatch<T>(fn: () => T): Option<T> {
  try {
    return some(fn());
  } catch {
    return none;
  }
}

/**
 * Traverse an array with an Option-returning function
 */
export function traverse<T, U>(
  items: readonly T[],
  fn: (item: T) => Option<U>
): Option<U[]> {
  const results: U[] = [];
  for (const item of items) {
    const result = fn(item);
    if (isNone(result)) return none;
    results.push(result.value);
  }
  return some(results);
}

/**
 * Filter and map in one operation
 */
export function filterMap<T, U>(
  items: readonly T[],
  fn: (item: T) => Option<U>
): U[] {
  const results: U[] = [];
  for (const item of items) {
    const result = fn(item);
    if (isSome(result)) {
      results.push(result.value);
    }
  }
  return results;
}
