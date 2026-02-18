import { LexerError } from '../lexer/lexer.js';
import { ParseError } from '../parser/parser.js';
import { TypeError } from '../types/type-checker.js';
import { EffectError } from '../effects/effect-checker.js';
import { Span } from '../lexer/token.js';

/**
 * Unified diagnostic type
 */
export type Diagnostic = LexerError | ParseError | TypeError | EffectError;

/**
 * Diagnostic severity
 */
export enum DiagnosticSeverity {
  Error = 'error',
  Warning = 'warning',
  Info = 'info',
}

/**
 * Format a diagnostic for display
 */
export function formatDiagnostic(
  diagnostic: Diagnostic,
  source: string,
  filename?: string
): string {
  const span = getSpan(diagnostic);
  const lines = source.split('\n');
  const line = lines[span.start.line - 1] ?? '';

  const location = filename
    ? `${filename}:${span.start.line}:${span.start.column}`
    : `${span.start.line}:${span.start.column}`;

  const pointer = ' '.repeat(span.start.column - 1) + '^';

  return [
    `error: ${diagnostic.message}`,
    `  --> ${location}`,
    `   |`,
    `${span.start.line.toString().padStart(3)} | ${line}`,
    `   | ${pointer}`,
  ].join('\n');
}

/**
 * Get the span from a diagnostic
 */
function getSpan(diagnostic: Diagnostic): Span {
  if ('span' in diagnostic) {
    return diagnostic.span;
  }
  if ('location' in diagnostic) {
    return {
      start: diagnostic.location,
      end: diagnostic.location,
    };
  }
  return {
    start: { line: 1, column: 1, offset: 0 },
    end: { line: 1, column: 1, offset: 0 },
  };
}

export { LexerError, ParseError, TypeError, EffectError };
