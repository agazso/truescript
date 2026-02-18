/**
 * Array utilities (pure functions)
 */

/**
 * Check if array is empty
 */
export function isEmpty<T>(arr: readonly T[]): boolean {
  return arr.length === 0;
}

/**
 * Check if array is non-empty
 */
export function isNonEmpty<T>(arr: readonly T[]): arr is readonly [T, ...T[]] {
  return arr.length > 0;
}

/**
 * Get the length
 */
export function length<T>(arr: readonly T[]): number {
  return arr.length;
}

/**
 * Get first element
 */
export function head<T>(arr: readonly T[]): T | undefined {
  return arr[0];
}

/**
 * Get last element
 */
export function last<T>(arr: readonly T[]): T | undefined {
  return arr[arr.length - 1];
}

/**
 * Get all elements except the first
 */
export function tail<T>(arr: readonly T[]): T[] {
  return arr.slice(1);
}

/**
 * Get all elements except the last
 */
export function init<T>(arr: readonly T[]): T[] {
  return arr.slice(0, -1);
}

/**
 * Get element at index
 */
export function at<T>(arr: readonly T[], index: number): T | undefined {
  if (index < 0) {
    index = arr.length + index;
  }
  return arr[index];
}

/**
 * Map over elements
 */
export function map<T, U>(arr: readonly T[], fn: (item: T, index: number) => U): U[] {
  return arr.map(fn);
}

/**
 * FlatMap over elements
 */
export function flatMap<T, U>(arr: readonly T[], fn: (item: T, index: number) => U[]): U[] {
  return arr.flatMap(fn);
}

/**
 * Filter elements
 */
export function filter<T>(arr: readonly T[], predicate: (item: T, index: number) => boolean): T[] {
  return arr.filter(predicate);
}

/**
 * Filter with type guard
 */
export function filterType<T, U extends T>(
  arr: readonly T[],
  guard: (item: T) => item is U
): U[] {
  return arr.filter(guard);
}

/**
 * Find first matching element
 */
export function find<T>(
  arr: readonly T[],
  predicate: (item: T, index: number) => boolean
): T | undefined {
  return arr.find(predicate);
}

/**
 * Find index of first matching element
 */
export function findIndex<T>(
  arr: readonly T[],
  predicate: (item: T, index: number) => boolean
): number {
  return arr.findIndex(predicate);
}

/**
 * Find last matching element
 */
export function findLast<T>(
  arr: readonly T[],
  predicate: (item: T, index: number) => boolean
): T | undefined {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (predicate(arr[i]!, i)) return arr[i];
  }
  return undefined;
}

/**
 * Check if some elements match
 */
export function some<T>(arr: readonly T[], predicate: (item: T, index: number) => boolean): boolean {
  return arr.some(predicate);
}

/**
 * Check if all elements match
 */
export function every<T>(arr: readonly T[], predicate: (item: T, index: number) => boolean): boolean {
  return arr.every(predicate);
}

/**
 * Check if array includes element
 */
export function includes<T>(arr: readonly T[], element: T): boolean {
  return arr.includes(element);
}

/**
 * Index of element
 */
export function indexOf<T>(arr: readonly T[], element: T): number {
  return arr.indexOf(element);
}

/**
 * Last index of element
 */
export function lastIndexOf<T>(arr: readonly T[], element: T): number {
  return arr.lastIndexOf(element);
}

/**
 * Reduce array
 */
export function reduce<T, U>(
  arr: readonly T[],
  fn: (acc: U, item: T, index: number) => U,
  initial: U
): U {
  return arr.reduce(fn, initial);
}

/**
 * Reduce from right
 */
export function reduceRight<T, U>(
  arr: readonly T[],
  fn: (acc: U, item: T, index: number) => U,
  initial: U
): U {
  return arr.reduceRight(fn, initial);
}

/**
 * Concatenate arrays
 */
export function concat<T>(...arrays: readonly (readonly T[])[]): T[] {
  return ([] as T[]).concat(...arrays);
}

/**
 * Flatten one level
 */
export function flatten<T>(arr: readonly (readonly T[])[]): T[] {
  return arr.flat();
}

/**
 * Flatten all levels
 */
export function flattenDeep<T>(arr: readonly unknown[]): T[] {
  return arr.flat(Infinity) as T[];
}

/**
 * Reverse array
 */
export function reverse<T>(arr: readonly T[]): T[] {
  return [...arr].reverse();
}

/**
 * Sort array
 */
export function sort<T>(arr: readonly T[], compare?: (a: T, b: T) => number): T[] {
  return [...arr].sort(compare);
}

/**
 * Sort by key
 */
export function sortBy<T, K>(
  arr: readonly T[],
  keyFn: (item: T) => K,
  compare?: (a: K, b: K) => number
): T[] {
  const cmp = compare ?? ((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return [...arr].sort((a, b) => cmp(keyFn(a), keyFn(b)));
}

/**
 * Take first n elements
 */
export function take<T>(arr: readonly T[], n: number): T[] {
  return arr.slice(0, n);
}

/**
 * Take last n elements
 */
export function takeLast<T>(arr: readonly T[], n: number): T[] {
  return arr.slice(-n);
}

/**
 * Take while predicate is true
 */
export function takeWhile<T>(arr: readonly T[], predicate: (item: T) => boolean): T[] {
  const result: T[] = [];
  for (const item of arr) {
    if (!predicate(item)) break;
    result.push(item);
  }
  return result;
}

/**
 * Drop first n elements
 */
export function drop<T>(arr: readonly T[], n: number): T[] {
  return arr.slice(n);
}

/**
 * Drop last n elements
 */
export function dropLast<T>(arr: readonly T[], n: number): T[] {
  return arr.slice(0, -n);
}

/**
 * Drop while predicate is true
 */
export function dropWhile<T>(arr: readonly T[], predicate: (item: T) => boolean): T[] {
  let i = 0;
  while (i < arr.length && predicate(arr[i]!)) {
    i++;
  }
  return arr.slice(i);
}

/**
 * Unique elements
 */
export function unique<T>(arr: readonly T[]): T[] {
  return [...new Set(arr)];
}

/**
 * Unique by key
 */
export function uniqueBy<T, K>(arr: readonly T[], keyFn: (item: T) => K): T[] {
  const seen = new Set<K>();
  const result: T[] = [];
  for (const item of arr) {
    const key = keyFn(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

/**
 * Group by key
 */
export function groupBy<T, K extends string | number | symbol>(
  arr: readonly T[],
  keyFn: (item: T) => K
): Record<K, T[]> {
  const result = {} as Record<K, T[]>;
  for (const item of arr) {
    const key = keyFn(item);
    if (!result[key]) {
      result[key] = [];
    }
    result[key].push(item);
  }
  return result;
}

/**
 * Partition by predicate
 */
export function partition<T>(
  arr: readonly T[],
  predicate: (item: T) => boolean
): [T[], T[]] {
  const pass: T[] = [];
  const fail: T[] = [];
  for (const item of arr) {
    if (predicate(item)) {
      pass.push(item);
    } else {
      fail.push(item);
    }
  }
  return [pass, fail];
}

/**
 * Zip two arrays
 */
export function zip<T, U>(a: readonly T[], b: readonly U[]): [T, U][] {
  const length = Math.min(a.length, b.length);
  const result: [T, U][] = [];
  for (let i = 0; i < length; i++) {
    result.push([a[i]!, b[i]!]);
  }
  return result;
}

/**
 * Zip with function
 */
export function zipWith<T, U, R>(
  a: readonly T[],
  b: readonly U[],
  fn: (t: T, u: U) => R
): R[] {
  const length = Math.min(a.length, b.length);
  const result: R[] = [];
  for (let i = 0; i < length; i++) {
    result.push(fn(a[i]!, b[i]!));
  }
  return result;
}

/**
 * Unzip array of pairs
 */
export function unzip<T, U>(arr: readonly [T, U][]): [T[], U[]] {
  const a: T[] = [];
  const b: U[] = [];
  for (const [t, u] of arr) {
    a.push(t);
    b.push(u);
  }
  return [a, b];
}

/**
 * Chunk array into smaller arrays
 */
export function chunk<T>(arr: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

/**
 * Sliding window
 */
export function sliding<T>(arr: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i <= arr.length - size; i++) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

/**
 * Interleave arrays
 */
export function interleave<T>(...arrays: readonly (readonly T[])[]): T[] {
  const result: T[] = [];
  const maxLength = Math.max(...arrays.map((a) => a.length));
  for (let i = 0; i < maxLength; i++) {
    for (const arr of arrays) {
      if (i < arr.length) {
        result.push(arr[i]!);
      }
    }
  }
  return result;
}

/**
 * Range of numbers
 */
export function range(start: number, end: number, step: number = 1): number[] {
  const result: number[] = [];
  if (step > 0) {
    for (let i = start; i < end; i += step) {
      result.push(i);
    }
  } else if (step < 0) {
    for (let i = start; i > end; i += step) {
      result.push(i);
    }
  }
  return result;
}

/**
 * Repeat a value
 */
export function repeat<T>(value: T, count: number): T[] {
  return Array(count).fill(value);
}

/**
 * Create array from function
 */
export function generate<T>(count: number, fn: (index: number) => T): T[] {
  return Array.from({ length: count }, (_, i) => fn(i));
}

/**
 * Intersection of arrays
 */
export function intersection<T>(a: readonly T[], b: readonly T[]): T[] {
  const setB = new Set(b);
  return a.filter((x) => setB.has(x));
}

/**
 * Difference of arrays (a - b)
 */
export function difference<T>(a: readonly T[], b: readonly T[]): T[] {
  const setB = new Set(b);
  return a.filter((x) => !setB.has(x));
}

/**
 * Union of arrays
 */
export function union<T>(a: readonly T[], b: readonly T[]): T[] {
  return [...new Set([...a, ...b])];
}

/**
 * Check if arrays are equal
 */
export function equals<T>(
  a: readonly T[],
  b: readonly T[],
  eq: (a: T, b: T) => boolean = (x, y) => x === y
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!eq(a[i]!, b[i]!)) return false;
  }
  return true;
}

/**
 * Insert element at index
 */
export function insert<T>(arr: readonly T[], index: number, item: T): T[] {
  return [...arr.slice(0, index), item, ...arr.slice(index)];
}

/**
 * Remove element at index
 */
export function removeAt<T>(arr: readonly T[], index: number): T[] {
  return [...arr.slice(0, index), ...arr.slice(index + 1)];
}

/**
 * Update element at index
 */
export function updateAt<T>(arr: readonly T[], index: number, item: T): T[] {
  return [...arr.slice(0, index), item, ...arr.slice(index + 1)];
}

/**
 * Modify element at index
 */
export function modifyAt<T>(arr: readonly T[], index: number, fn: (item: T) => T): T[] {
  if (index < 0 || index >= arr.length) return [...arr];
  return [...arr.slice(0, index), fn(arr[index]!), ...arr.slice(index + 1)];
}
