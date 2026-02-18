/**
 * Either type for representing success or failure
 * Re-export from effect module with additional utilities
 */
export {
  Either,
  Left,
  Right,
  left,
  right,
  isLeft,
  isRight,
} from './effect.js';

import { Either, Left, Right, left, right, isLeft, isRight } from './effect.js';

/**
 * Map over the right value
 */
export function map<E, A, B>(either: Either<E, A>, fn: (a: A) => B): Either<E, B> {
  if (isLeft(either)) {
    return either;
  }
  return right(fn(either.right));
}

/**
 * Map over the left value
 */
export function mapLeft<E, E2, A>(either: Either<E, A>, fn: (e: E) => E2): Either<E2, A> {
  if (isLeft(either)) {
    return left(fn(either.left));
  }
  return either;
}

/**
 * FlatMap over the right value
 */
export function flatMap<E, A, E2, B>(
  either: Either<E, A>,
  fn: (a: A) => Either<E2, B>
): Either<E | E2, B> {
  if (isLeft(either)) {
    return either;
  }
  return fn(either.right);
}

/**
 * Get the right value or a default
 */
export function getOrElse<E, A>(either: Either<E, A>, defaultValue: A): A {
  if (isLeft(either)) {
    return defaultValue;
  }
  return either.right;
}

/**
 * Get the right value or compute a default from the error
 */
export function getOrElseW<E, A, B>(
  either: Either<E, A>,
  onLeft: (e: E) => B
): A | B {
  if (isLeft(either)) {
    return onLeft(either.left);
  }
  return either.right;
}

/**
 * Fold over an Either
 */
export function fold<E, A, B>(
  either: Either<E, A>,
  onLeft: (e: E) => B,
  onRight: (a: A) => B
): B {
  if (isLeft(either)) {
    return onLeft(either.left);
  }
  return onRight(either.right);
}

/**
 * Match over an Either (alias for fold)
 */
export const match = fold;

/**
 * Swap left and right
 */
export function swap<E, A>(either: Either<E, A>): Either<A, E> {
  if (isLeft(either)) {
    return right(either.left);
  }
  return left(either.right);
}

/**
 * Try to execute a function and wrap the result in Either
 */
export function tryCatch<E, A>(
  fn: () => A,
  onError: (e: unknown) => E
): Either<E, A> {
  try {
    return right(fn());
  } catch (e) {
    return left(onError(e));
  }
}

/**
 * Sequence an array of Eithers
 */
export function sequence<E, A>(
  eithers: readonly Either<E, A>[]
): Either<E, A[]> {
  const results: A[] = [];

  for (const either of eithers) {
    if (isLeft(either)) {
      return either;
    }
    results.push(either.right);
  }

  return right(results);
}

/**
 * Traverse an array with an Either-returning function
 */
export function traverse<E, A, B>(
  items: readonly A[],
  fn: (a: A) => Either<E, B>
): Either<E, B[]> {
  const results: B[] = [];

  for (const item of items) {
    const result = fn(item);
    if (isLeft(result)) {
      return result;
    }
    results.push(result.right);
  }

  return right(results);
}

/**
 * Check if a value satisfies a predicate
 */
export function filterOrElse<E, A>(
  either: Either<E, A>,
  predicate: (a: A) => boolean,
  onFalse: (a: A) => E
): Either<E, A> {
  if (isLeft(either)) {
    return either;
  }
  if (predicate(either.right)) {
    return either;
  }
  return left(onFalse(either.right));
}

/**
 * Convert a nullable value to Either
 */
export function fromNullable<E, A>(
  value: A | null | undefined,
  onNullable: () => E
): Either<E, A> {
  if (value === null || value === undefined) {
    return left(onNullable());
  }
  return right(value);
}

/**
 * Convert an Either to a nullable value
 */
export function toNullable<E, A>(either: Either<E, A>): A | null {
  if (isLeft(either)) {
    return null;
  }
  return either.right;
}

/**
 * Convert an Either to undefined
 */
export function toUndefined<E, A>(either: Either<E, A>): A | undefined {
  if (isLeft(either)) {
    return undefined;
  }
  return either.right;
}
