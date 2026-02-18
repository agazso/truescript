// Pure utility functions
export * as StringUtils from './string.js';
export * as NumberUtils from './number.js';
export * as ArrayUtils from './array.js';

// Functional types as namespaces
export * as OptionUtils from './option.js';
export * as ResultUtils from './result.js';

// Re-export commonly used types
export type { Option, Some, None } from './option.js';
export type { Result, Ok, Err } from './result.js';

// Re-export constructors
export { some, none, isSome, isNone } from './option.js';
export { ok, err, isOk, isErr } from './result.js';
