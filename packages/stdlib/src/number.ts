/**
 * Number utilities (pure functions)
 */

/**
 * Parse a string to number
 */
export function parse(s: string): number | undefined {
  const n = parseFloat(s);
  return isNaN(n) ? undefined : n;
}

/**
 * Parse a string to integer
 */
export function parseInt(s: string, radix: number = 10): number | undefined {
  const n = globalThis.parseInt(s, radix);
  return isNaN(n) ? undefined : n;
}

/**
 * Check if a value is a valid number (not NaN)
 */
export function isValid(n: number): boolean {
  return !isNaN(n) && isFinite(n);
}

/**
 * Check if two numbers are equal (handles NaN correctly)
 */
export function equals(a: number, b: number): boolean {
  if (isNaN(a) && isNaN(b)) return true;
  return a === b;
}

/**
 * Compare two numbers
 */
export function compare(a: number, b: number): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Clamp a number to a range
 */
export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

/**
 * Check if number is in range (inclusive)
 */
export function inRange(n: number, min: number, max: number): boolean {
  return n >= min && n <= max;
}

/**
 * Get the sign of a number
 */
export function sign(n: number): -1 | 0 | 1 {
  if (n > 0) return 1;
  if (n < 0) return -1;
  return 0;
}

/**
 * Get absolute value
 */
export function abs(n: number): number {
  return Math.abs(n);
}

/**
 * Round to nearest integer
 */
export function round(n: number): number {
  return Math.round(n);
}

/**
 * Round down
 */
export function floor(n: number): number {
  return Math.floor(n);
}

/**
 * Round up
 */
export function ceil(n: number): number {
  return Math.ceil(n);
}

/**
 * Truncate (remove decimal part)
 */
export function trunc(n: number): number {
  return Math.trunc(n);
}

/**
 * Round to specified decimal places
 */
export function roundTo(n: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

/**
 * Get minimum
 */
export function min(...numbers: number[]): number {
  return Math.min(...numbers);
}

/**
 * Get maximum
 */
export function max(...numbers: number[]): number {
  return Math.max(...numbers);
}

/**
 * Sum numbers
 */
export function sum(numbers: readonly number[]): number {
  return numbers.reduce((a, b) => a + b, 0);
}

/**
 * Calculate average
 */
export function average(numbers: readonly number[]): number {
  if (numbers.length === 0) return NaN;
  return sum(numbers) / numbers.length;
}

/**
 * Calculate median
 */
export function median(numbers: readonly number[]): number {
  if (numbers.length === 0) return NaN;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[mid]!;
}

/**
 * Calculate product
 */
export function product(numbers: readonly number[]): number {
  return numbers.reduce((a, b) => a * b, 1);
}

/**
 * Power
 */
export function pow(base: number, exponent: number): number {
  return Math.pow(base, exponent);
}

/**
 * Square root
 */
export function sqrt(n: number): number {
  return Math.sqrt(n);
}

/**
 * Cube root
 */
export function cbrt(n: number): number {
  return Math.cbrt(n);
}

/**
 * Natural logarithm
 */
export function log(n: number): number {
  return Math.log(n);
}

/**
 * Base 10 logarithm
 */
export function log10(n: number): number {
  return Math.log10(n);
}

/**
 * Base 2 logarithm
 */
export function log2(n: number): number {
  return Math.log2(n);
}

/**
 * Exponential (e^n)
 */
export function exp(n: number): number {
  return Math.exp(n);
}

/**
 * Check if integer
 */
export function isInteger(n: number): boolean {
  return Number.isInteger(n);
}

/**
 * Check if positive
 */
export function isPositive(n: number): boolean {
  return n > 0;
}

/**
 * Check if negative
 */
export function isNegative(n: number): boolean {
  return n < 0;
}

/**
 * Check if zero
 */
export function isZero(n: number): boolean {
  return n === 0;
}

/**
 * Check if even
 */
export function isEven(n: number): boolean {
  return n % 2 === 0;
}

/**
 * Check if odd
 */
export function isOdd(n: number): boolean {
  return n % 2 !== 0;
}

/**
 * Convert to fixed decimal string
 */
export function toFixed(n: number, decimals: number): string {
  return n.toFixed(decimals);
}

/**
 * Convert to exponential notation
 */
export function toExponential(n: number, decimals?: number): string {
  return n.toExponential(decimals);
}

/**
 * Convert to precision
 */
export function toPrecision(n: number, precision: number): string {
  return n.toPrecision(precision);
}

/**
 * Convert to string with radix
 */
export function toString(n: number, radix?: number): string {
  return n.toString(radix);
}

/**
 * Linear interpolation
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Map a value from one range to another
 */
export function mapRange(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
): number {
  return outMin + ((value - inMin) * (outMax - outMin)) / (inMax - inMin);
}

/**
 * Get greatest common divisor
 */
export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

/**
 * Get least common multiple
 */
export function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

/**
 * Factorial
 */
export function factorial(n: number): number {
  if (n < 0) return NaN;
  if (n === 0 || n === 1) return 1;
  let result = 1;
  for (let i = 2; i <= n; i++) {
    result *= i;
  }
  return result;
}

/**
 * Check if prime
 */
export function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let i = 3; i <= Math.sqrt(n); i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

// Constants
export const PI = Math.PI;
export const E = Math.E;
export const EPSILON = Number.EPSILON;
export const MAX_VALUE = Number.MAX_VALUE;
export const MIN_VALUE = Number.MIN_VALUE;
export const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
export const MIN_SAFE_INTEGER = Number.MIN_SAFE_INTEGER;
export const POSITIVE_INFINITY = Number.POSITIVE_INFINITY;
export const NEGATIVE_INFINITY = Number.NEGATIVE_INFINITY;
export const NAN = Number.NaN;
