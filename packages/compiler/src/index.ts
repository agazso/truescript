export * from './lexer/index.js';
export * from './parser/index.js';
export * as AST from './ast/index.js';
export * as Types from './types/types.js';
export { TypeChecker, typeCheck, TypeError, TypeEnv, Substitution } from './types/type-checker.js';
export * from './effects/index.js';
export * from './codegen/index.js';
export * from './errors/index.js';

import { Lexer, tokenize } from './lexer/index.js';
import { Parser, parse } from './parser/index.js';
import { TypeChecker, typeCheck, TypeError } from './types/index.js';
import { checkEffects, EffectError } from './effects/index.js';
import { Emitter, emit, EmitterOptions } from './codegen/index.js';
import { Diagnostic, formatDiagnostic } from './errors/index.js';
import * as AST from './ast/index.js';

/**
 * Compilation result
 */
export interface CompilationResult {
  success: boolean;
  output?: string;
  ast?: AST.Program;
  errors: Diagnostic[];
}

/**
 * Compiler options
 */
export interface CompilerOptions extends EmitterOptions {
  skipTypeCheck?: boolean;
  skipEffectCheck?: boolean;
}

/**
 * Compile Truescript source to TypeScript
 */
export function compile(source: string, options: CompilerOptions = {}): CompilationResult {
  const errors: Diagnostic[] = [];

  // Parse
  let ast: AST.Program;
  try {
    ast = parse(source);
  } catch (e) {
    if (e instanceof Error && 'span' in e) {
      return { success: false, errors: [e as Diagnostic] };
    }
    throw e;
  }

  // Type check
  if (!options.skipTypeCheck) {
    const typeResult = typeCheck(ast);
    errors.push(...typeResult.errors);
  }

  // Effect check
  if (!options.skipEffectCheck) {
    const effectErrors = checkEffects(ast);
    errors.push(...effectErrors);
  }

  // If there are errors, don't emit
  if (errors.length > 0) {
    return { success: false, ast, errors };
  }

  // Emit TypeScript
  const output = emit(ast, options);

  return { success: true, output, ast, errors: [] };
}

/**
 * Parse source code to AST without type checking
 */
export function parseOnly(source: string): { ast?: AST.Program; error?: Diagnostic } {
  try {
    const ast = parse(source);
    return { ast };
  } catch (e) {
    if (e instanceof Error && 'span' in e) {
      return { error: e as Diagnostic };
    }
    throw e;
  }
}

/**
 * Type check an AST
 */
export function check(ast: AST.Program): Diagnostic[] {
  const typeResult = typeCheck(ast);
  const effectErrors = checkEffects(ast);
  return [...typeResult.errors, ...effectErrors];
}
