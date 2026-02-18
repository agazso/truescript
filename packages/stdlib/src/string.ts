/**
 * String utilities (pure functions)
 */

/**
 * Convert a value to string
 */
export function from(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return '[function]';
  if (Array.isArray(value)) return `[${value.map(from).join(', ')}]`;
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '[object]';
    }
  }
  return String(value);
}

/**
 * Check if a string is empty
 */
export function isEmpty(s: string): boolean {
  return s.length === 0;
}

/**
 * Check if a string is blank (empty or whitespace only)
 */
export function isBlank(s: string): boolean {
  return s.trim().length === 0;
}

/**
 * Check if a string is not empty
 */
export function isNonEmpty(s: string): boolean {
  return s.length > 0;
}

/**
 * Get the length of a string
 */
export function length(s: string): number {
  return s.length;
}

/**
 * Get character at index
 */
export function charAt(s: string, index: number): string | undefined {
  if (index < 0 || index >= s.length) return undefined;
  return s[index];
}

/**
 * Get character code at index
 */
export function charCodeAt(s: string, index: number): number | undefined {
  if (index < 0 || index >= s.length) return undefined;
  return s.charCodeAt(index);
}

/**
 * Concatenate strings
 */
export function concat(...strings: string[]): string {
  return strings.join('');
}

/**
 * Check if string contains substring
 */
export function contains(s: string, search: string): boolean {
  return s.includes(search);
}

/**
 * Check if string starts with prefix
 */
export function startsWith(s: string, prefix: string): boolean {
  return s.startsWith(prefix);
}

/**
 * Check if string ends with suffix
 */
export function endsWith(s: string, suffix: string): boolean {
  return s.endsWith(suffix);
}

/**
 * Find index of substring
 */
export function indexOf(s: string, search: string, fromIndex?: number): number {
  return s.indexOf(search, fromIndex);
}

/**
 * Find last index of substring
 */
export function lastIndexOf(s: string, search: string, fromIndex?: number): number {
  return s.lastIndexOf(search, fromIndex);
}

/**
 * Get substring
 */
export function substring(s: string, start: number, end?: number): string {
  return s.substring(start, end);
}

/**
 * Slice a string
 */
export function slice(s: string, start: number, end?: number): string {
  return s.slice(start, end);
}

/**
 * Convert to uppercase
 */
export function toUpperCase(s: string): string {
  return s.toUpperCase();
}

/**
 * Convert to lowercase
 */
export function toLowerCase(s: string): string {
  return s.toLowerCase();
}

/**
 * Capitalize first letter
 */
export function capitalize(s: string): string {
  if (s.length === 0) return s;
  return s[0]!.toUpperCase() + s.slice(1);
}

/**
 * Uncapitalize first letter
 */
export function uncapitalize(s: string): string {
  if (s.length === 0) return s;
  return s[0]!.toLowerCase() + s.slice(1);
}

/**
 * Trim whitespace from both ends
 */
export function trim(s: string): string {
  return s.trim();
}

/**
 * Trim whitespace from start
 */
export function trimStart(s: string): string {
  return s.trimStart();
}

/**
 * Trim whitespace from end
 */
export function trimEnd(s: string): string {
  return s.trimEnd();
}

/**
 * Pad start of string
 */
export function padStart(s: string, length: number, fillString?: string): string {
  return s.padStart(length, fillString);
}

/**
 * Pad end of string
 */
export function padEnd(s: string, length: number, fillString?: string): string {
  return s.padEnd(length, fillString);
}

/**
 * Repeat a string
 */
export function repeat(s: string, count: number): string {
  return s.repeat(count);
}

/**
 * Replace first occurrence
 */
export function replace(s: string, search: string, replacement: string): string {
  return s.replace(search, replacement);
}

/**
 * Replace all occurrences
 */
export function replaceAll(s: string, search: string, replacement: string): string {
  return s.split(search).join(replacement);
}

/**
 * Split by separator
 */
export function split(s: string, separator: string, limit?: number): string[] {
  return s.split(separator, limit);
}

/**
 * Join array elements
 */
export function join(strings: readonly string[], separator?: string): string {
  return strings.join(separator);
}

/**
 * Reverse a string
 */
export function reverse(s: string): string {
  return s.split('').reverse().join('');
}

/**
 * Check if strings are equal (case-sensitive)
 */
export function equals(a: string, b: string): boolean {
  return a === b;
}

/**
 * Check if strings are equal (case-insensitive)
 */
export function equalsIgnoreCase(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/**
 * Compare strings
 */
export function compare(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Compare strings (case-insensitive)
 */
export function compareIgnoreCase(a: string, b: string): number {
  return compare(a.toLowerCase(), b.toLowerCase());
}

/**
 * Convert to camelCase
 */
export function toCamelCase(s: string): string {
  return s
    .replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''))
    .replace(/^[A-Z]/, (c) => c.toLowerCase());
}

/**
 * Convert to PascalCase
 */
export function toPascalCase(s: string): string {
  const camel = toCamelCase(s);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

/**
 * Convert to snake_case
 */
export function toSnakeCase(s: string): string {
  return s
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/[-\s]+/g, '_')
    .replace(/^_/, '');
}

/**
 * Convert to kebab-case
 */
export function toKebabCase(s: string): string {
  return toSnakeCase(s).replace(/_/g, '-');
}

/**
 * Count occurrences of substring
 */
export function count(s: string, search: string): number {
  if (search.length === 0) return 0;
  let count = 0;
  let pos = 0;
  while ((pos = s.indexOf(search, pos)) !== -1) {
    count++;
    pos += search.length;
  }
  return count;
}

/**
 * Truncate string to max length
 */
export function truncate(s: string, maxLength: number, suffix: string = '...'): string {
  if (s.length <= maxLength) return s;
  return s.slice(0, maxLength - suffix.length) + suffix;
}

/**
 * Word wrap
 */
export function wordWrap(s: string, width: number): string[] {
  const lines: string[] = [];
  const words = s.split(/\s+/);
  let currentLine = '';

  for (const word of words) {
    if (currentLine.length === 0) {
      currentLine = word;
    } else if (currentLine.length + 1 + word.length <= width) {
      currentLine += ' ' + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Match against regex
 */
export function match(s: string, pattern: RegExp): RegExpMatchArray | null {
  return s.match(pattern);
}

/**
 * Test against regex
 */
export function test(s: string, pattern: RegExp): boolean {
  return pattern.test(s);
}
