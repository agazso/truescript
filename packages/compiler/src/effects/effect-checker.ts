import * as AST from '../ast/nodes.js';
import { Span } from '../lexer/token.js';

/**
 * Effect error
 */
export class EffectError extends Error {
  constructor(
    message: string,
    public readonly span: Span
  ) {
    super(`${message} at line ${span.start.line}, column ${span.start.column}`);
    this.name = 'EffectError';
  }
}

/**
 * Set of global objects that require effects to access
 */
const EFFECTFUL_GLOBALS = new Set([
  'console',
  'window',
  'document',
  'fetch',
  'localStorage',
  'sessionStorage',
  'XMLHttpRequest',
  'WebSocket',
  'setTimeout',
  'setInterval',
  'clearTimeout',
  'clearInterval',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'process',
  'require',
  '__dirname',
  '__filename',
  'Buffer',
  'global',
  'Math.random', // Math.random is effectful due to side effects
]);

/**
 * Effectful function names (from runtime)
 */
const EFFECTFUL_FUNCTIONS = new Set([
  'Console.log',
  'Console.error',
  'Console.warn',
  'Console.info',
  'Http.get',
  'Http.post',
  'Http.put',
  'Http.delete',
  'Http.patch',
  'File.read',
  'File.write',
  'File.exists',
  'File.delete',
  'Random.next',
  'Random.nextInt',
  'Clock.now',
  'Clock.sleep',
]);

/**
 * Effect context
 */
interface EffectContext {
  isEffectful: boolean;
  functionName?: string;
  span?: Span;
}

/**
 * Effect checker
 * Verifies that effectful operations are not called from pure contexts
 */
export class EffectChecker {
  private errors: EffectError[] = [];
  private contextStack: EffectContext[] = [];
  private definedFunctions = new Map<string, boolean>(); // name -> isEffectful

  /**
   * Check if a return type annotation indicates an effectful function
   * A function is effectful if it returns Effect<...>
   */
  private isEffectReturnType(returnType: AST.TypeAnnotation | undefined): boolean {
    if (!returnType) return false;
    if (returnType.kind === 'EffectType') return true;
    if (returnType.kind === 'TypeReference') {
      const name = returnType.name;
      if (name.kind === 'Identifier' && name.name === 'Effect') return true;
    }
    return false;
  }

  /**
   * Check a program for effect violations
   */
  check(program: AST.Program): EffectError[] {
    this.errors = [];
    this.contextStack = [];
    this.definedFunctions.clear();

    // First pass: collect function definitions
    this.collectFunctions(program);

    // Second pass: check effect usage
    for (const stmt of program.statements) {
      this.checkStatement(stmt);
    }

    return this.errors;
  }

  /**
   * Get current effect context
   */
  private currentContext(): EffectContext {
    if (this.contextStack.length === 0) {
      return { isEffectful: true }; // Top level is effectful
    }
    return this.contextStack[this.contextStack.length - 1]!;
  }

  /**
   * Push a new effect context
   */
  private pushContext(ctx: EffectContext): void {
    this.contextStack.push(ctx);
  }

  /**
   * Pop the current effect context
   */
  private popContext(): void {
    this.contextStack.pop();
  }

  /**
   * Collect function definitions
   */
  private collectFunctions(program: AST.Program): void {
    for (const stmt of program.statements) {
      this.collectFunctionDefs(stmt);
    }
  }

  private collectFunctionDefs(stmt: AST.Statement): void {
    switch (stmt.kind) {
      case 'FunctionDeclaration':
        this.definedFunctions.set(stmt.name.name, this.isEffectReturnType(stmt.returnType));
        break;

      case 'ExportDeclaration':
        if (stmt.declaration) {
          this.collectFunctionDefs(stmt.declaration);
        }
        break;

      case 'BlockStatement':
        for (const s of stmt.statements) {
          this.collectFunctionDefs(s);
        }
        break;
    }
  }

  /**
   * Check a statement
   */
  private checkStatement(stmt: AST.Statement): void {
    switch (stmt.kind) {
      case 'VariableDeclaration':
        if (stmt.initializer) {
          this.checkExpression(stmt.initializer);
        }
        break;

      case 'FunctionDeclaration':
        this.pushContext({
          isEffectful: this.isEffectReturnType(stmt.returnType),
          functionName: stmt.name.name,
          span: stmt.span,
        });
        this.checkStatement(stmt.body);
        this.popContext();
        break;

      case 'ExpressionStatement':
        this.checkExpression(stmt.expression);
        break;

      case 'ReturnStatement':
        if (stmt.argument) {
          this.checkExpression(stmt.argument);
        }
        break;

      case 'IfStatement':
        this.checkExpression(stmt.condition);
        this.checkStatement(stmt.consequent);
        if (stmt.alternate) {
          this.checkStatement(stmt.alternate);
        }
        break;

      case 'WhileStatement':
        this.checkExpression(stmt.condition);
        this.checkStatement(stmt.body);
        break;

      case 'ForStatement':
        this.checkExpression(stmt.iterable);
        this.checkStatement(stmt.body);
        break;

      case 'BlockStatement':
        for (const s of stmt.statements) {
          this.checkStatement(s);
        }
        break;

      case 'ExportDeclaration':
        if (stmt.declaration) {
          this.checkStatement(stmt.declaration);
        }
        break;
    }
  }

  /**
   * Check an expression
   */
  private checkExpression(expr: AST.Expression): void {
    switch (expr.kind) {
      case 'Identifier':
        this.checkIdentifier(expr);
        break;

      case 'ArrayLiteral':
        for (const el of expr.elements) {
          if (el.kind === 'SpreadElement') {
            this.checkExpression(el.argument);
          } else {
            this.checkExpression(el);
          }
        }
        break;

      case 'ObjectLiteral':
        for (const prop of expr.properties) {
          this.checkExpression(prop.value);
        }
        break;

      case 'BinaryExpression':
        this.checkExpression(expr.left);
        this.checkExpression(expr.right);
        break;

      case 'UnaryExpression':
        this.checkExpression(expr.argument);
        break;

      case 'CallExpression':
        this.checkCallExpression(expr);
        break;

      case 'MemberExpression':
        this.checkMemberExpression(expr);
        break;

      case 'IndexExpression':
        this.checkExpression(expr.object);
        this.checkExpression(expr.index);
        break;

      case 'ArrowFunction':
        this.pushContext({
          isEffectful: this.isEffectReturnType(expr.returnType),
          span: expr.span,
        });
        if (expr.body.kind === 'BlockStatement') {
          this.checkStatement(expr.body);
        } else {
          this.checkExpression(expr.body);
        }
        this.popContext();
        break;

      case 'ConditionalExpression':
        this.checkExpression(expr.condition);
        this.checkExpression(expr.consequent);
        this.checkExpression(expr.alternate);
        break;

      case 'AwaitExpression':
        // await is always in an effectful context
        this.checkAwaitExpression(expr);
        break;

      case 'DoExpression':
        // Do expressions are effectful
        this.checkDoExpression(expr);
        break;

      case 'MatchExpression':
        this.checkExpression(expr.discriminant);
        for (const matchCase of expr.cases) {
          this.checkExpression(matchCase.body);
        }
        break;

      case 'AssignmentExpression':
        this.checkExpression(expr.right);
        if (expr.left.kind === 'MemberExpression') {
          this.checkMemberExpression(expr.left);
        } else if (expr.left.kind === 'IndexExpression') {
          this.checkExpression(expr.left.object);
          this.checkExpression(expr.left.index);
        }
        break;
    }
  }

  /**
   * Check an identifier for effectful global access
   */
  private checkIdentifier(id: AST.Identifier): void {
    const ctx = this.currentContext();

    if (!ctx.isEffectful && EFFECTFUL_GLOBALS.has(id.name)) {
      this.errors.push(new EffectError(
        `Cannot access effectful global '${id.name}' in pure function${ctx.functionName ? ` '${ctx.functionName}'` : ''}`,
        id.span
      ));
    }
  }

  /**
   * Check a call expression
   */
  private checkCallExpression(expr: AST.CallExpression): void {
    const ctx = this.currentContext();

    // Check arguments first
    for (const arg of expr.arguments) {
      this.checkExpression(arg);
    }

    // Check callee
    this.checkExpression(expr.callee);

    // Check if calling an effectful function from pure context
    if (!ctx.isEffectful) {
      const calleeName = this.getCalleeName(expr.callee);

      if (calleeName) {
        // Check against known effectful functions
        if (EFFECTFUL_FUNCTIONS.has(calleeName)) {
          this.errors.push(new EffectError(
            `Cannot call effectful function '${calleeName}' in pure function${ctx.functionName ? ` '${ctx.functionName}'` : ''}`,
            expr.span
          ));
        }

        // Check against user-defined effectful functions
        const isEffectful = this.definedFunctions.get(calleeName);
        if (isEffectful === true) {
          this.errors.push(new EffectError(
            `Cannot call effectful function '${calleeName}' in pure function${ctx.functionName ? ` '${ctx.functionName}'` : ''}`,
            expr.span
          ));
        }
      }
    }
  }

  /**
   * Check a member expression
   */
  private checkMemberExpression(expr: AST.MemberExpression): void {
    const ctx = this.currentContext();

    this.checkExpression(expr.object);

    // Check for effectful member access
    if (!ctx.isEffectful) {
      const fullName = this.getMemberName(expr);
      if (fullName && EFFECTFUL_GLOBALS.has(fullName)) {
        this.errors.push(new EffectError(
          `Cannot access effectful member '${fullName}' in pure function${ctx.functionName ? ` '${ctx.functionName}'` : ''}`,
          expr.span
        ));
      }
    }
  }

  /**
   * Check an await expression
   */
  private checkAwaitExpression(expr: AST.AwaitExpression): void {
    const ctx = this.currentContext();

    if (!ctx.isEffectful) {
      this.errors.push(new EffectError(
        `Cannot use 'await' in pure function${ctx.functionName ? ` '${ctx.functionName}'` : ''}. Add an Effect<T> return type`,
        expr.span
      ));
    }

    this.checkExpression(expr.argument);
  }

  /**
   * Check a do expression
   */
  private checkDoExpression(expr: AST.DoExpression): void {
    const ctx = this.currentContext();

    if (!ctx.isEffectful) {
      this.errors.push(new EffectError(
        `Cannot use 'do' expression in pure function${ctx.functionName ? ` '${ctx.functionName}'` : ''}. Add an Effect<T> return type`,
        expr.span
      ));
    }

    for (const binding of expr.bindings) {
      this.checkExpression(binding.value);
    }

    this.checkExpression(expr.body);
  }

  /**
   * Get the name of a callee expression
   */
  private getCalleeName(expr: AST.Expression): string | undefined {
    if (expr.kind === 'Identifier') {
      return expr.name;
    }

    if (expr.kind === 'MemberExpression') {
      return this.getMemberName(expr);
    }

    return undefined;
  }

  /**
   * Get the full name of a member expression
   */
  private getMemberName(expr: AST.MemberExpression): string | undefined {
    const parts: string[] = [];
    let current: AST.Expression = expr;

    while (current.kind === 'MemberExpression') {
      parts.unshift(current.property.name);
      current = current.object;
    }

    if (current.kind === 'Identifier') {
      parts.unshift(current.name);
      return parts.join('.');
    }

    return undefined;
  }
}

/**
 * Check a program for effect violations
 */
export function checkEffects(program: AST.Program): EffectError[] {
  const checker = new EffectChecker();
  return checker.check(program);
}
