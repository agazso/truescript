import * as AST from '../ast/nodes.js';
import { Span } from '../lexer/token.js';
import * as T from './types.js';

/**
 * Check if a type annotation indicates an effectful function (returns Effect<...>)
 */
function isEffectReturnType(returnType: AST.TypeAnnotation | undefined): boolean {
  if (!returnType) return false;
  if (returnType.kind === 'EffectType') return true;
  if (returnType.kind === 'TypeReference') {
    const name = returnType.name;
    if (name.kind === 'Identifier' && name.name === 'Effect') return true;
  }
  return false;
}

/**
 * Type error
 */
export class TypeError extends Error {
  constructor(
    message: string,
    public readonly span: Span
  ) {
    super(`${message} at line ${span.start.line}, column ${span.start.column}`);
    this.name = 'TypeError';
  }
}

/**
 * Type environment (symbol table)
 */
export class TypeEnv {
  private bindings = new Map<string, T.Type>();
  private typeAliases = new Map<string, T.Type>();

  constructor(private parent?: TypeEnv) {}

  /**
   * Define a binding
   */
  define(name: string, type: T.Type): void {
    this.bindings.set(name, type);
  }

  /**
   * Look up a binding
   */
  lookup(name: string): T.Type | undefined {
    const local = this.bindings.get(name);
    if (local) return local;
    return this.parent?.lookup(name);
  }

  /**
   * Define a type alias
   */
  defineType(name: string, type: T.Type): void {
    this.typeAliases.set(name, type);
  }

  /**
   * Look up a type alias
   */
  lookupType(name: string): T.Type | undefined {
    const local = this.typeAliases.get(name);
    if (local) return local;
    return this.parent?.lookupType(name);
  }

  /**
   * Create a child environment
   */
  child(): TypeEnv {
    return new TypeEnv(this);
  }
}

/**
 * Unification substitution
 */
export class Substitution {
  private mapping = new Map<number, T.Type>();

  /**
   * Add a mapping from type variable to type
   */
  set(id: number, type: T.Type): void {
    this.mapping.set(id, type);
  }

  /**
   * Get the type for a variable
   */
  get(id: number): T.Type | undefined {
    return this.mapping.get(id);
  }

  /**
   * Apply substitution to a type
   */
  apply(type: T.Type): T.Type {
    return T.substitute(type, this.mapping);
  }

  /**
   * Compose two substitutions
   */
  compose(other: Substitution): Substitution {
    const result = new Substitution();

    // Apply this substitution to all types in other
    for (const [id, type] of other.mapping) {
      result.set(id, this.apply(type));
    }

    // Add all mappings from this
    for (const [id, type] of this.mapping) {
      if (!result.mapping.has(id)) {
        result.set(id, type);
      }
    }

    return result;
  }
}

/**
 * Type checker with Hindley-Milner style inference
 */
export class TypeChecker {
  private env: TypeEnv;
  private substitution = new Substitution();
  private errors: TypeError[] = [];

  constructor() {
    this.env = this.createGlobalEnv();
  }

  /**
   * Create the global type environment with built-ins
   */
  private createGlobalEnv(): TypeEnv {
    const env = new TypeEnv();

    // Built-in types
    env.defineType('Number', T.NUMBER_TYPE);
    env.defineType('String', T.STRING_TYPE);
    env.defineType('Boolean', T.BOOLEAN_TYPE);
    env.defineType('undefined', T.UNDEFINED_TYPE);

    // Built-in functions for String
    const stringFromNumber = T.createFunction(
      [{ name: 'value', type: T.NUMBER_TYPE, optional: false }],
      T.STRING_TYPE
    );
    // fromOrEmpty accepts String | Undefined and returns String (empty for undefined)
    const stringFromOrEmpty = T.createFunction(
      [{ name: 'value', type: T.createUnion([T.STRING_TYPE, T.UNDEFINED_TYPE]), optional: false }],
      T.STRING_TYPE
    );
    env.define('String', T.createObject(
      new Map([
        ['from', { type: stringFromNumber, optional: false, readonly: true }],
        ['fromOrEmpty', { type: stringFromOrEmpty, optional: false, readonly: true }],
      ])
    ));

    // Built-in functions for Number
    const numberEquals = T.createFunction(
      [
        { name: 'a', type: T.NUMBER_TYPE, optional: false },
        { name: 'b', type: T.NUMBER_TYPE, optional: false },
      ],
      T.BOOLEAN_TYPE
    );
    // Result<Number, String> for Number.parseInt
    // Defined as a single object with all properties to work without type narrowing
    // When _tag is 'Ok', value is valid; when _tag is 'Err', error is valid
    const resultNumberString = T.createObject(new Map([
      ['_tag', { type: T.STRING_TYPE, optional: false, readonly: true }],
      ['value', { type: T.NUMBER_TYPE, optional: false, readonly: true }],
      ['error', { type: T.STRING_TYPE, optional: false, readonly: true }],
    ]));
    const numberParseInt = T.createFunction(
      [
        { name: 'value', type: T.STRING_TYPE, optional: false },
        { name: 'radix', type: T.NUMBER_TYPE, optional: true },
      ],
      resultNumberString
    );
    env.define('Number', T.createObject(
      new Map([
        ['equals', { type: numberEquals, optional: false, readonly: true }],
        ['parseInt', { type: numberParseInt, optional: false, readonly: true }],
      ])
    ));

    // Console effect service
    const consoleLogType = T.createFunction(
      [{ name: 'args', type: T.UNKNOWN_TYPE, optional: false }],
      T.createEffect(T.UNDEFINED_TYPE),
      true // effectful
    );
    env.define('Console', T.createObject(
      new Map([
        ['log', { type: consoleLogType, optional: false, readonly: true }],
        ['error', { type: consoleLogType, optional: false, readonly: true }],
        ['warn', { type: consoleLogType, optional: false, readonly: true }],
        ['info', { type: consoleLogType, optional: false, readonly: true }],
        ['debug', { type: consoleLogType, optional: false, readonly: true }],
      ])
    ));

    // Http effect service
    // HttpResponse type: { status: Number, statusText: String, headers: Object, data: unknown }
    const httpResponseType = T.createObject(
      new Map([
        ['status', { type: T.NUMBER_TYPE, optional: false, readonly: true }],
        ['statusText', { type: T.STRING_TYPE, optional: false, readonly: true }],
        ['headers', { type: T.UNKNOWN_TYPE, optional: false, readonly: true }],
        ['data', { type: T.UNKNOWN_TYPE, optional: false, readonly: true }],
      ])
    );
    // HttpError type for error channel
    const httpErrorType = T.UNKNOWN_TYPE;

    const httpGetType = T.createFunction(
      [{ name: 'url', type: T.STRING_TYPE, optional: false }],
      T.createEffect(httpResponseType, httpErrorType),
      true
    );
    const httpPostType = T.createFunction(
      [
        { name: 'url', type: T.STRING_TYPE, optional: false },
        { name: 'body', type: T.UNKNOWN_TYPE, optional: true },
      ],
      T.createEffect(httpResponseType, httpErrorType),
      true
    );
    env.define('Http', T.createObject(
      new Map([
        ['get', { type: httpGetType, optional: false, readonly: true }],
        ['post', { type: httpPostType, optional: false, readonly: true }],
        ['put', { type: httpPostType, optional: false, readonly: true }],
        ['patch', { type: httpPostType, optional: false, readonly: true }],
        ['delete', { type: httpGetType, optional: false, readonly: true }],
      ])
    ));

    // Effect static methods
    const effectSucceedType = T.createFunction(
      [{ name: 'value', type: T.createTypeVar(), optional: false }],
      T.createEffect(T.createTypeVar()),
      false
    );
    const effectFailType = T.createFunction(
      [{ name: 'error', type: T.createTypeVar(), optional: false }],
      T.createEffect(T.NEVER_TYPE, T.createTypeVar()),
      false
    );
    const effectSyncType = T.createFunction(
      [{ name: 'fn', type: T.createFunction([], T.createTypeVar()), optional: false }],
      T.createEffect(T.createTypeVar()),
      false
    );
    env.define('Effect', T.createObject(
      new Map([
        ['succeed', { type: effectSucceedType, optional: false, readonly: true }],
        ['fail', { type: effectFailType, optional: false, readonly: true }],
        ['sync', { type: effectSyncType, optional: false, readonly: true }],
      ])
    ));

    // FileSystem effect service
    const fileSystemErrorType = T.UNKNOWN_TYPE;
    const fileSystemReadFileType = T.createFunction(
      [{ name: 'path', type: T.STRING_TYPE, optional: false }],
      T.createEffect(T.STRING_TYPE, fileSystemErrorType),
      true // effectful
    );
    env.define('FileSystem', T.createObject(
      new Map([
        ['readFile', { type: fileSystemReadFileType, optional: false, readonly: true }],
      ])
    ));

    return env;
  }

  /**
   * Check a program
   */
  check(program: AST.Program): { errors: TypeError[]; types: Map<AST.BaseNode, T.Type> } {
    this.errors = [];
    const types = new Map<AST.BaseNode, T.Type>();

    for (const stmt of program.statements) {
      const type = this.checkStatement(stmt, types);
      types.set(stmt, type);
    }

    return { errors: this.errors, types };
  }

  /**
   * Check a statement
   */
  private checkStatement(stmt: AST.Statement, types: Map<AST.BaseNode, T.Type>): T.Type {
    switch (stmt.kind) {
      case 'VariableDeclaration':
        return this.checkVariableDeclaration(stmt, types);

      case 'FunctionDeclaration':
        return this.checkFunctionDeclaration(stmt, types);

      case 'TypeDeclaration':
        return this.checkTypeDeclaration(stmt, types);

      case 'ExpressionStatement': {
        const exprType = this.checkExpression(stmt.expression, types);
        const appliedType = this.substitution.apply(exprType);
        // Check if discarding an Effect - this is likely a bug since Effects are lazy
        if (appliedType.kind === 'Effect') {
          this.errors.push(new TypeError(
            "Effect expression is discarded. Effects are lazy and won't execute unless awaited, returned, or assigned. " +
            "Use 'await' to execute, or 'let _ = ...' to explicitly discard.",
            stmt.span
          ));
        }
        return exprType;
      }

      case 'ReturnStatement':
        if (stmt.argument) {
          return this.checkExpression(stmt.argument, types);
        }
        return T.UNDEFINED_TYPE;

      case 'BreakStatement':
        if (stmt.argument) {
          return this.checkExpression(stmt.argument, types);
        }
        return T.UNDEFINED_TYPE;

      case 'IfStatement':
        return this.checkIfStatement(stmt, types);

      case 'WhileStatement':
        return this.checkWhileStatement(stmt, types);

      case 'ForStatement':
        return this.checkForStatement(stmt, types);

      case 'BlockStatement':
        return this.checkBlockStatement(stmt, types);

      case 'ImportDeclaration':
        // TODO: Implement module resolution
        return T.UNDEFINED_TYPE;

      case 'ExportDeclaration':
        if (stmt.declaration) {
          return this.checkStatement(stmt.declaration, types);
        }
        return T.UNDEFINED_TYPE;
    }
  }

  /**
   * Check a variable declaration
   */
  private checkVariableDeclaration(
    decl: AST.VariableDeclaration,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    let declaredType: T.Type | undefined;

    if (decl.typeAnnotation) {
      declaredType = this.resolveTypeAnnotation(decl.typeAnnotation);
    }

    let inferredType: T.Type;
    if (decl.initializer) {
      inferredType = this.checkExpression(decl.initializer, types);

      if (declaredType) {
        // Check that initializer type matches declared type
        if (!T.isAssignableTo(this.substitution.apply(inferredType), declaredType)) {
          this.errors.push(new TypeError(
            `Type '${T.typeToString(inferredType)}' is not assignable to type '${T.typeToString(declaredType)}'`,
            decl.span
          ));
        }
        inferredType = declaredType;
      }
    } else if (declaredType) {
      inferredType = declaredType;
    } else {
      this.errors.push(new TypeError(
        'Variable declaration requires either a type annotation or an initializer',
        decl.span
      ));
      inferredType = T.UNKNOWN_TYPE;
    }

    this.env.define(decl.name.name, inferredType);
    types.set(decl.name, inferredType);

    return inferredType;
  }

  /**
   * Check a function declaration
   */
  private checkFunctionDeclaration(
    decl: AST.FunctionDeclaration,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    // Create a new environment for the function body
    const funcEnv = this.env.child();
    const savedEnv = this.env;
    this.env = funcEnv;

    // Process type parameters
    const typeParams: T.TypeVariable[] = [];
    if (decl.typeParameters) {
      for (const param of decl.typeParameters) {
        const tv = T.createTypeVar(param.name.name);
        typeParams.push(tv);
        funcEnv.defineType(param.name.name, tv);
      }
    }

    // Process parameters
    const params: T.ParameterInfo[] = [];
    for (const param of decl.parameters) {
      let paramType: T.Type;
      if (param.type) {
        paramType = this.resolveTypeAnnotation(param.type);
      } else {
        paramType = T.createTypeVar();
      }

      params.push({
        name: param.name.name,
        type: paramType,
        optional: param.optional,
        defaultValue: param.defaultValue !== undefined,
      });

      funcEnv.define(param.name.name, paramType);
      types.set(param.name, paramType);
    }

    // Resolve return type
    let returnType: T.Type;
    if (decl.returnType) {
      returnType = this.resolveTypeAnnotation(decl.returnType);
    } else {
      returnType = T.createTypeVar();
    }

    // Determine if function is effectful from return type
    const isEffectful = isEffectReturnType(decl.returnType);

    // Create function type early to support recursive calls
    const funcType = T.createFunction(params, returnType, isEffectful, typeParams);

    // Define function in both outer env (for external calls) and inner env (for recursion)
    savedEnv.define(decl.name.name, funcType);
    funcEnv.define(decl.name.name, funcType);

    // Check function body
    const bodyType = this.checkBlockStatement(decl.body, types);

    // Unify inferred body type with declared return type
    // For effectful functions, the return type is Effect<A>, but the body returns A
    if (isEffectful && returnType.kind === 'Effect') {
      this.unify(bodyType, returnType.successType, decl.body.span);
    } else {
      this.unify(bodyType, returnType, decl.body.span);
    }

    this.env = savedEnv;

    types.set(decl.name, funcType);
    types.set(decl, funcType);

    return funcType;
  }

  /**
   * Check a type declaration
   */
  private checkTypeDeclaration(
    decl: AST.TypeDeclaration,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    let type = this.resolveTypeAnnotation(decl.type);

    if (decl.isDistinct && type.kind === 'Object') {
      type = { ...type, isDistinct: decl.name.name };
    }

    this.env.defineType(decl.name.name, type);

    return type;
  }

  /**
   * Check an if statement
   */
  private checkIfStatement(
    stmt: AST.IfStatement,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const condType = this.checkExpression(stmt.condition, types);
    this.unify(condType, T.BOOLEAN_TYPE, stmt.condition.span);

    const conseqType = this.checkBlockStatement(stmt.consequent, types);

    if (stmt.alternate) {
      let altType: T.Type;
      if (stmt.alternate.kind === 'BlockStatement') {
        altType = this.checkBlockStatement(stmt.alternate, types);
      } else {
        altType = this.checkIfStatement(stmt.alternate, types);
      }
      return T.createUnion([conseqType, altType]);
    }

    return conseqType;
  }

  /**
   * Check a while statement
   */
  private checkWhileStatement(
    stmt: AST.WhileStatement,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const condType = this.checkExpression(stmt.condition, types);
    this.unify(condType, T.BOOLEAN_TYPE, stmt.condition.span);

    this.checkBlockStatement(stmt.body, types);

    return T.UNDEFINED_TYPE;
  }

  /**
   * Check a for statement
   */
  private checkForStatement(
    stmt: AST.ForStatement,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const iterableType = this.checkExpression(stmt.iterable, types);

    // Get element type from iterable
    let elementType: T.Type;
    if (iterableType.kind === 'Array') {
      elementType = iterableType.elementType;
    } else if (iterableType.kind === 'Tuple') {
      elementType = T.createUnion(iterableType.elements);
    } else {
      this.errors.push(new TypeError(
        `Type '${T.typeToString(iterableType)}' is not iterable`,
        stmt.iterable.span
      ));
      elementType = T.UNKNOWN_TYPE;
    }

    // Create child environment with loop variable
    const loopEnv = this.env.child();
    const savedEnv = this.env;
    this.env = loopEnv;

    loopEnv.define(stmt.variable.name, elementType);
    types.set(stmt.variable, elementType);

    this.checkBlockStatement(stmt.body, types);

    this.env = savedEnv;

    return T.UNDEFINED_TYPE;
  }

  /**
   * Check a block statement
   */
  private checkBlockStatement(
    block: AST.BlockStatement,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const blockEnv = this.env.child();
    const savedEnv = this.env;
    this.env = blockEnv;

    let lastType: T.Type = T.UNDEFINED_TYPE;

    for (const stmt of block.statements) {
      lastType = this.checkStatement(stmt, types);

      // If it's a return or break statement, that's the block type
      if (stmt.kind === 'ReturnStatement' || stmt.kind === 'BreakStatement') {
        break;
      }
    }

    this.env = savedEnv;

    return lastType;
  }

  /**
   * Check an expression
   */
  private checkExpression(expr: AST.Expression, types: Map<AST.BaseNode, T.Type>): T.Type {
    let type: T.Type;

    switch (expr.kind) {
      case 'Identifier':
        type = this.checkIdentifier(expr);
        break;

      case 'NumberLiteral':
        type = T.NUMBER_TYPE;
        break;

      case 'StringLiteral':
        type = T.STRING_TYPE;
        break;

      case 'BooleanLiteral':
        type = T.BOOLEAN_TYPE;
        break;

      case 'UndefinedLiteral':
        type = T.UNDEFINED_TYPE;
        break;

      case 'ArrayLiteral':
        type = this.checkArrayLiteral(expr, types);
        break;

      case 'ObjectLiteral':
        type = this.checkObjectLiteral(expr, types);
        break;

      case 'BinaryExpression':
        type = this.checkBinaryExpression(expr, types);
        break;

      case 'UnaryExpression':
        type = this.checkUnaryExpression(expr, types);
        break;

      case 'CallExpression':
        type = this.checkCallExpression(expr, types);
        break;

      case 'MemberExpression':
        type = this.checkMemberExpression(expr, types);
        break;

      case 'IndexExpression':
        type = this.checkIndexExpression(expr, types);
        break;

      case 'ArrowFunction':
        type = this.checkArrowFunction(expr, types);
        break;

      case 'ConditionalExpression':
        type = this.checkConditionalExpression(expr, types);
        break;

      case 'AwaitExpression':
        type = this.checkAwaitExpression(expr, types);
        break;

      case 'DoExpression':
        type = this.checkDoExpression(expr, types);
        break;

      case 'MatchExpression':
        type = this.checkMatchExpression(expr, types);
        break;

      case 'AssignmentExpression':
        type = this.checkAssignmentExpression(expr, types);
        break;

      case 'BlockExpression':
        type = this.checkBlockExpression(expr, types);
        break;

      case 'IfExpression':
        type = this.checkIfExpression(expr, types);
        break;

      default:
        type = T.UNKNOWN_TYPE;
    }

    types.set(expr, type);
    return type;
  }

  /**
   * Check an identifier
   */
  private checkIdentifier(id: AST.Identifier): T.Type {
    const type = this.env.lookup(id.name);
    if (!type) {
      this.errors.push(new TypeError(`Unknown identifier '${id.name}'`, id.span));
      return T.UNKNOWN_TYPE;
    }
    return type;
  }

  /**
   * Check an array literal
   */
  private checkArrayLiteral(
    expr: AST.ArrayLiteral,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    if (expr.elements.length === 0) {
      return T.createArray(T.createTypeVar());
    }

    const elementTypes: T.Type[] = [];
    for (const el of expr.elements) {
      if (el.kind === 'SpreadElement') {
        const spreadType = this.checkExpression(el.argument, types);
        if (spreadType.kind === 'Array') {
          elementTypes.push(spreadType.elementType);
        } else {
          this.errors.push(new TypeError(
            `Spread argument must be an array`,
            el.span
          ));
        }
      } else {
        elementTypes.push(this.checkExpression(el, types));
      }
    }

    const unifiedType = this.findCommonType(elementTypes, expr.span);
    return T.createArray(unifiedType);
  }

  /**
   * Check an object literal
   */
  private checkObjectLiteral(
    expr: AST.ObjectLiteral,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const properties = new Map<string, T.PropertyInfo>();

    for (const prop of expr.properties) {
      const key = prop.key.kind === 'Identifier' ? prop.key.name : prop.key.value;
      const valueType = this.checkExpression(prop.value, types);

      properties.set(key, {
        type: valueType,
        optional: false,
        readonly: false,
      });
    }

    return T.createObject(properties);
  }

  /**
   * Check a binary expression
   */
  private checkBinaryExpression(
    expr: AST.BinaryExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const leftType = this.checkExpression(expr.left, types);
    const rightType = this.checkExpression(expr.right, types);

    switch (expr.operator) {
      case '+':
        // String concatenation or number addition
        if (leftType.kind === 'Primitive' && leftType.name === 'String') {
          this.unify(rightType, T.STRING_TYPE, expr.right.span);
          return T.STRING_TYPE;
        }
        if (rightType.kind === 'Primitive' && rightType.name === 'String') {
          this.unify(leftType, T.STRING_TYPE, expr.left.span);
          return T.STRING_TYPE;
        }
        this.unify(leftType, T.NUMBER_TYPE, expr.left.span);
        this.unify(rightType, T.NUMBER_TYPE, expr.right.span);
        return T.NUMBER_TYPE;

      case '-':
      case '*':
      case '/':
      case '%':
      case '**':
        this.unify(leftType, T.NUMBER_TYPE, expr.left.span);
        this.unify(rightType, T.NUMBER_TYPE, expr.right.span);
        return T.NUMBER_TYPE;

      case '===':
      case '!==':
        // Allow comparing any types
        return T.BOOLEAN_TYPE;

      case '<':
      case '>':
      case '<=':
      case '>=':
        this.unify(leftType, T.NUMBER_TYPE, expr.left.span);
        this.unify(rightType, T.NUMBER_TYPE, expr.right.span);
        return T.BOOLEAN_TYPE;

      case '&&':
      case '||':
        this.unify(leftType, T.BOOLEAN_TYPE, expr.left.span);
        this.unify(rightType, T.BOOLEAN_TYPE, expr.right.span);
        return T.BOOLEAN_TYPE;
    }
  }

  /**
   * Check a unary expression
   */
  private checkUnaryExpression(
    expr: AST.UnaryExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const argType = this.checkExpression(expr.argument, types);

    switch (expr.operator) {
      case '!':
        this.unify(argType, T.BOOLEAN_TYPE, expr.argument.span);
        return T.BOOLEAN_TYPE;

      case '-':
      case '+':
        this.unify(argType, T.NUMBER_TYPE, expr.argument.span);
        return T.NUMBER_TYPE;
    }
  }

  /**
   * Check a call expression
   */
  private checkCallExpression(
    expr: AST.CallExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const calleeType = this.checkExpression(expr.callee, types);
    let appliedType = this.substitution.apply(calleeType);

    if (appliedType.kind !== 'Function') {
      this.errors.push(new TypeError(
        `Type '${T.typeToString(appliedType)}' is not callable`,
        expr.callee.span
      ));
      return T.UNKNOWN_TYPE;
    }

    // Handle explicit type arguments
    if (expr.typeArguments && expr.typeArguments.length > 0) {
      // Collect type variables from the function type
      const typeVars = this.collectTypeVars(appliedType);

      // Unify type variables with provided type arguments
      for (let i = 0; i < Math.min(expr.typeArguments.length, typeVars.length); i++) {
        const providedType = this.resolveTypeAnnotation(expr.typeArguments[i]!);
        this.unify(typeVars[i]!, providedType, expr.span);
      }

      // Re-apply substitution after unifying type arguments
      appliedType = this.substitution.apply(appliedType) as T.FunctionType;
    }

    // Check argument count
    const minArgs = appliedType.parameters.filter((p) => !p.optional && !p.defaultValue).length;
    const maxArgs = appliedType.parameters.length;

    if (expr.arguments.length < minArgs) {
      this.errors.push(new TypeError(
        `Expected at least ${minArgs} arguments, got ${expr.arguments.length}`,
        expr.span
      ));
    } else if (expr.arguments.length > maxArgs) {
      this.errors.push(new TypeError(
        `Expected at most ${maxArgs} arguments, got ${expr.arguments.length}`,
        expr.span
      ));
    }

    // Check argument types
    for (let i = 0; i < Math.min(expr.arguments.length, appliedType.parameters.length); i++) {
      const argType = this.checkExpression(expr.arguments[i]!, types);
      const paramType = appliedType.parameters[i]!.type;
      this.unify(argType, paramType, expr.arguments[i]!.span);
    }

    return this.substitution.apply(appliedType.returnType);
  }

  /**
   * Collect type variables from a type in order of first occurrence
   */
  private collectTypeVars(type: T.Type): T.TypeVariable[] {
    const vars: T.TypeVariable[] = [];
    const seen = new Set<number>();

    const collect = (t: T.Type): void => {
      switch (t.kind) {
        case 'TypeVariable':
          if (!seen.has(t.id)) {
            seen.add(t.id);
            vars.push(t);
          }
          break;
        case 'Function':
          for (const p of t.parameters) {
            collect(p.type);
          }
          collect(t.returnType);
          break;
        case 'Effect':
          collect(t.successType);
          if (t.errorType) collect(t.errorType);
          if (t.requirementType) collect(t.requirementType);
          break;
        case 'Array':
          collect(t.elementType);
          break;
        case 'Object':
          for (const p of t.properties.values()) {
            collect(p.type);
          }
          break;
        case 'Union':
          for (const m of t.types) {
            collect(m);
          }
          break;
        case 'Tuple':
          for (const e of t.elements) {
            collect(e);
          }
          break;
      }
    };

    collect(type);
    return vars;
  }

  /**
   * Check a member expression
   */
  private checkMemberExpression(
    expr: AST.MemberExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const objectType = this.checkExpression(expr.object, types);
    const appliedType = this.substitution.apply(objectType);

    if (appliedType.kind === 'Object') {
      // Check for Effect static methods (Effect.succeed, Effect.fail, etc.)
      // Create fresh type variables for each access to ensure proper polymorphism
      if (expr.object.kind === 'Identifier' && expr.object.name === 'Effect') {
        switch (expr.property.name) {
          case 'succeed': {
            // succeed<A>(value: A): Effect<A>
            const valueType = T.createTypeVar();
            return T.createFunction(
              [{ name: 'value', type: valueType, optional: false }],
              T.createEffect(valueType)
            );
          }
          case 'fail': {
            // fail<E>(error: E): Effect<never, E>
            const errorType = T.createTypeVar();
            return T.createFunction(
              [{ name: 'error', type: errorType, optional: false }],
              T.createEffect(T.NEVER_TYPE, errorType)
            );
          }
          case 'sync': {
            // sync<A>(fn: () => A): Effect<A>
            const resultType = T.createTypeVar();
            return T.createFunction(
              [{
                name: 'fn',
                type: T.createFunction([], resultType),
                optional: false,
              }],
              T.createEffect(resultType)
            );
          }
          case 'service': {
            // service<R>(): Effect<R, never, R>
            const serviceType = T.createTypeVar();
            return T.createFunction(
              [],
              T.createEffect(serviceType, T.NEVER_TYPE, serviceType)
            );
          }
        }
      }

      const prop = appliedType.properties.get(expr.property.name);
      if (!prop) {
        this.errors.push(new TypeError(
          `Property '${expr.property.name}' does not exist on type '${T.typeToString(appliedType)}'`,
          expr.property.span
        ));
        return T.UNKNOWN_TYPE;
      }
      return prop.type;
    }

    // Handle array methods
    if (appliedType.kind === 'Array') {
      switch (expr.property.name) {
        case 'length':
          return T.NUMBER_TYPE;
        case 'map': {
          const elemType = appliedType.elementType;
          const resultType = T.createTypeVar();
          const mapFn = T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'elem', type: elemType, optional: false }],
                resultType
              ),
              optional: false,
            }],
            T.createArray(resultType)
          );
          return mapFn;
        }
        case 'filter': {
          const elemType = appliedType.elementType;
          const filterFn = T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'elem', type: elemType, optional: false }],
                T.BOOLEAN_TYPE
              ),
              optional: false,
            }],
            appliedType
          );
          return filterFn;
        }
        case 'forEach': {
          const elemType = appliedType.elementType;
          const forEachFn = T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'elem', type: elemType, optional: false }],
                T.UNDEFINED_TYPE
              ),
              optional: false,
            }],
            T.UNDEFINED_TYPE
          );
          return forEachFn;
        }
        case 'push': {
          return T.createFunction(
            [{ name: 'item', type: appliedType.elementType, optional: false }],
            T.NUMBER_TYPE
          );
        }
      }
    }

    // Handle string methods
    if (appliedType.kind === 'Primitive' && appliedType.name === 'String') {
      switch (expr.property.name) {
        case 'length':
          return T.NUMBER_TYPE;
        case 'toUpperCase':
        case 'toLowerCase':
        case 'trim':
          return T.createFunction([], T.STRING_TYPE);
        case 'split':
          return T.createFunction(
            [{ name: 'separator', type: T.STRING_TYPE, optional: false }],
            T.createArray(T.STRING_TYPE)
          );
        case 'includes':
          return T.createFunction(
            [{ name: 'searchString', type: T.STRING_TYPE, optional: false }],
            T.BOOLEAN_TYPE
          );
      }
    }

    // Handle Effect methods
    if (appliedType.kind === 'Effect') {
      switch (expr.property.name) {
        case 'map': {
          // map<B>(fn: (a: A) => B): Effect<B, E, R>
          const resultType = T.createTypeVar();
          return T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'a', type: appliedType.successType, optional: false }],
                resultType
              ),
              optional: false,
            }],
            T.createEffect(resultType, appliedType.errorType, appliedType.requirementType)
          );
        }
        case 'flatMap':
        case 'chain': {
          // flatMap<B, E2, R2>(fn: (a: A) => Effect<B, E2, R2>): Effect<B, E | E2, R | R2>
          const successType = T.createTypeVar();
          const errorType = T.createTypeVar();
          const resultEffect = T.createEffect(successType, errorType);
          // Combine error types if both exist
          const combinedError = appliedType.errorType
            ? T.createUnion([appliedType.errorType, errorType])
            : errorType;
          return T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'a', type: appliedType.successType, optional: false }],
                resultEffect
              ),
              optional: false,
            }],
            T.createEffect(successType, combinedError, appliedType.requirementType)
          );
        }
        case 'catchAll': {
          // catchAll<B, E2, R2>(fn: (e: E) => Effect<B, E2, R2>): Effect<A | B, E2, R | R2>
          const recoverySuccess = T.createTypeVar();
          const recoveryError = T.createTypeVar();
          const recoveryEffect = T.createEffect(recoverySuccess, recoveryError);
          return T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'e', type: appliedType.errorType ?? T.NEVER_TYPE, optional: false }],
                recoveryEffect
              ),
              optional: false,
            }],
            T.createEffect(
              T.createUnion([appliedType.successType, recoverySuccess]),
              recoveryError,
              appliedType.requirementType
            )
          );
        }
        case 'mapError': {
          // mapError<E2>(fn: (e: E) => E2): Effect<A, E2, R>
          const newErrorType = T.createTypeVar();
          return T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'e', type: appliedType.errorType ?? T.NEVER_TYPE, optional: false }],
                newErrorType
              ),
              optional: false,
            }],
            T.createEffect(appliedType.successType, newErrorType, appliedType.requirementType)
          );
        }
        case 'provide': {
          // provide<R2>(service: R2): Effect<A, E, Exclude<R, R2>>
          // Simplified: just removes requirement type
          return T.createFunction(
            [{ name: 'service', type: T.UNKNOWN_TYPE, optional: false }],
            T.createEffect(appliedType.successType, appliedType.errorType)
          );
        }
        case 'tap': {
          // tap<E2, R2>(fn: (a: A) => Effect<any, E2, R2>): Effect<A, E | E2, R | R2>
          const tapError = T.createTypeVar();
          const tapEffect = T.createEffect(T.UNKNOWN_TYPE, tapError);
          const combinedError = appliedType.errorType
            ? T.createUnion([appliedType.errorType, tapError])
            : tapError;
          return T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'a', type: appliedType.successType, optional: false }],
                tapEffect
              ),
              optional: false,
            }],
            T.createEffect(appliedType.successType, combinedError, appliedType.requirementType)
          );
        }
        case 'tapError': {
          // tapError<E2, R2>(fn: (e: E) => Effect<any, E2, R2>): Effect<A, E | E2, R | R2>
          const tapError = T.createTypeVar();
          const tapEffect = T.createEffect(T.UNKNOWN_TYPE, tapError);
          const combinedError = appliedType.errorType
            ? T.createUnion([appliedType.errorType, tapError])
            : tapError;
          return T.createFunction(
            [{
              name: 'fn',
              type: T.createFunction(
                [{ name: 'e', type: appliedType.errorType ?? T.NEVER_TYPE, optional: false }],
                tapEffect
              ),
              optional: false,
            }],
            T.createEffect(appliedType.successType, combinedError, appliedType.requirementType)
          );
        }
        case 'run': {
          // run(): Promise<Either<E, A>>
          // Simplified: return unknown since we don't have Promise type
          return T.createFunction([], T.UNKNOWN_TYPE);
        }
        case 'runOrThrow': {
          // runOrThrow(): Promise<A>
          // Simplified: return the success type (actual Promise wrapping ignored)
          return T.createFunction([], appliedType.successType);
        }
      }
    }

    // Handle union types - check if any members have the property
    if (appliedType.kind === 'Union') {
      const propertyTypes: T.Type[] = [];
      let allMembersHaveProperty = true;
      for (const member of appliedType.types) {
        const memberType = this.substitution.apply(member);
        if (memberType.kind === 'Object') {
          const prop = memberType.properties.get(expr.property.name);
          if (prop) {
            propertyTypes.push(prop.type);
          } else {
            allMembersHaveProperty = false;
          }
        } else {
          allMembersHaveProperty = false;
        }
      }
      // If no members have the property, it's an error
      if (propertyTypes.length === 0) {
        this.errors.push(new TypeError(
          `Property '${expr.property.name}' does not exist on type '${T.typeToString(appliedType)}'`,
          expr.property.span
        ));
        return T.UNKNOWN_TYPE;
      }
      // If some members don't have the property, include undefined in the result
      if (!allMembersHaveProperty) {
        propertyTypes.push(T.UNDEFINED_TYPE);
      }
      // Return union of all property types
      if (propertyTypes.length === 1) {
        return propertyTypes[0]!;
      }
      return T.createUnion(propertyTypes);
    }

    this.errors.push(new TypeError(
      `Property '${expr.property.name}' does not exist on type '${T.typeToString(appliedType)}'`,
      expr.property.span
    ));
    return T.UNKNOWN_TYPE;
  }

  /**
   * Check an index expression
   */
  private checkIndexExpression(
    expr: AST.IndexExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const objectType = this.checkExpression(expr.object, types);
    const indexType = this.checkExpression(expr.index, types);
    const appliedType = this.substitution.apply(objectType);

    if (appliedType.kind === 'Array') {
      this.unify(indexType, T.NUMBER_TYPE, expr.index.span);
      return T.createUnion([appliedType.elementType, T.UNDEFINED_TYPE]);
    }

    if (appliedType.kind === 'Tuple') {
      this.unify(indexType, T.NUMBER_TYPE, expr.index.span);
      return T.createUnion([...appliedType.elements, T.UNDEFINED_TYPE]);
    }

    if (appliedType.kind === 'Object') {
      this.unify(indexType, T.STRING_TYPE, expr.index.span);
      // Return union of all property types | undefined
      const propTypes = Array.from(appliedType.properties.values()).map((p) => p.type);
      return T.createUnion([...propTypes, T.UNDEFINED_TYPE]);
    }

    this.errors.push(new TypeError(
      `Type '${T.typeToString(appliedType)}' cannot be indexed`,
      expr.object.span
    ));
    return T.UNKNOWN_TYPE;
  }

  /**
   * Check an arrow function
   */
  private checkArrowFunction(
    expr: AST.ArrowFunction,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const funcEnv = this.env.child();
    const savedEnv = this.env;
    this.env = funcEnv;

    // Process parameters
    const params: T.ParameterInfo[] = [];
    for (const param of expr.parameters) {
      let paramType: T.Type;
      if (param.type) {
        paramType = this.resolveTypeAnnotation(param.type);
      } else {
        paramType = T.createTypeVar();
      }

      params.push({
        name: param.name.name,
        type: paramType,
        optional: param.optional,
        defaultValue: param.defaultValue !== undefined,
      });

      funcEnv.define(param.name.name, paramType);
      types.set(param.name, paramType);
    }

    // Check body
    let returnType: T.Type;
    if (expr.body.kind === 'BlockStatement') {
      returnType = this.checkBlockStatement(expr.body, types);
    } else {
      returnType = this.checkExpression(expr.body, types);
    }

    // Handle declared return type
    if (expr.returnType) {
      const declaredReturn = this.resolveTypeAnnotation(expr.returnType);
      this.unify(returnType, declaredReturn, expr.body.span);
      returnType = declaredReturn;
    }

    this.env = savedEnv;

    return T.createFunction(params, returnType, isEffectReturnType(expr.returnType));
  }

  /**
   * Check a conditional expression
   */
  private checkConditionalExpression(
    expr: AST.ConditionalExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const condType = this.checkExpression(expr.condition, types);
    this.unify(condType, T.BOOLEAN_TYPE, expr.condition.span);

    const conseqType = this.checkExpression(expr.consequent, types);
    const altType = this.checkExpression(expr.alternate, types);

    return T.createUnion([conseqType, altType]);
  }

  /**
   * Check an await expression
   */
  private checkAwaitExpression(
    expr: AST.AwaitExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const argType = this.checkExpression(expr.argument, types);
    const appliedType = this.substitution.apply(argType);

    // If it's an Effect<T>, return T (unwrap the effect)
    if (appliedType.kind === 'Effect') {
      return appliedType.successType;
    }

    // Like JavaScript: await nonEffect === nonEffect
    // Non-effect values pass through unchanged
    return appliedType;
  }

  /**
   * Check a do expression
   */
  private checkDoExpression(
    expr: AST.DoExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const doEnv = this.env.child();
    const savedEnv = this.env;
    this.env = doEnv;

    for (const binding of expr.bindings) {
      const valueType = this.checkExpression(binding.value, types);
      const appliedType = this.substitution.apply(valueType);

      let boundType: T.Type;
      if (appliedType.kind === 'Effect') {
        boundType = appliedType.successType;
      } else {
        this.errors.push(new TypeError(
          `Do binding requires an Effect type, got '${T.typeToString(appliedType)}'`,
          binding.value.span
        ));
        boundType = T.UNKNOWN_TYPE;
      }

      doEnv.define(binding.name.name, boundType);
      types.set(binding.name, boundType);
    }

    const bodyType = this.checkExpression(expr.body, types);

    this.env = savedEnv;

    // Result is an Effect containing the body type
    return T.createEffect(bodyType);
  }

  /**
   * Check a match expression
   */
  private checkMatchExpression(
    expr: AST.MatchExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const discriminantType = this.checkExpression(expr.discriminant, types);

    const caseTypes: T.Type[] = [];
    for (const matchCase of expr.cases) {
      const matchEnv = this.env.child();
      const savedEnv = this.env;
      this.env = matchEnv;

      this.checkPattern(matchCase.pattern, discriminantType, types);
      const bodyType = this.checkExpression(matchCase.body, types);
      caseTypes.push(bodyType);

      this.env = savedEnv;
    }

    return T.createUnion(caseTypes);
  }

  /**
   * Check a pattern and bind variables
   */
  private checkPattern(
    pattern: AST.Pattern,
    matchType: T.Type,
    types: Map<AST.BaseNode, T.Type>
  ): void {
    switch (pattern.kind) {
      case 'Identifier':
        this.env.define(pattern.name, matchType);
        types.set(pattern, matchType);
        break;

      case 'WildcardPattern':
        // Wildcard matches anything
        break;

      case 'LiteralPattern':
        // Type check the literal against the match type
        break;

      case 'ObjectPattern':
        if (matchType.kind === 'Object') {
          for (const prop of pattern.properties) {
            const propType = matchType.properties.get(prop.key.name);
            if (propType) {
              if (prop.value) {
                this.checkPattern(prop.value, propType.type, types);
              } else {
                this.env.define(prop.key.name, propType.type);
                types.set(prop.key, propType.type);
              }
            }
          }
        }
        break;

      case 'ArrayPattern':
        if (matchType.kind === 'Array') {
          for (const elem of pattern.elements) {
            if (elem) {
              this.checkPattern(elem, matchType.elementType, types);
            }
          }
          if (pattern.rest) {
            this.env.define(pattern.rest.name, matchType);
            types.set(pattern.rest, matchType);
          }
        }
        break;
    }
  }

  /**
   * Check an assignment expression
   */
  private checkAssignmentExpression(
    expr: AST.AssignmentExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const rightType = this.checkExpression(expr.right, types);

    let leftType: T.Type;
    if (expr.left.kind === 'Identifier') {
      const existing = this.env.lookup(expr.left.name);
      if (!existing) {
        this.errors.push(new TypeError(
          `Unknown identifier '${expr.left.name}'`,
          expr.left.span
        ));
        return T.UNKNOWN_TYPE;
      }
      leftType = existing;
    } else if (expr.left.kind === 'MemberExpression') {
      leftType = this.checkMemberExpression(expr.left, types);
    } else {
      leftType = this.checkIndexExpression(expr.left, types);
    }

    if (expr.operator === '=') {
      if (!T.isAssignableTo(rightType, leftType)) {
        this.errors.push(new TypeError(
          `Type '${T.typeToString(rightType)}' is not assignable to type '${T.typeToString(leftType)}'`,
          expr.span
        ));
      }
      return rightType;
    }

    // Compound assignment
    this.unify(leftType, T.NUMBER_TYPE, expr.left.span);
    this.unify(rightType, T.NUMBER_TYPE, expr.right.span);
    return T.NUMBER_TYPE;
  }

  /**
   * Check a block expression
   */
  private checkBlockExpression(
    expr: AST.BlockExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    // Reuse block checking logic by creating a fake BlockStatement
    const fakeBlock: AST.BlockStatement = {
      kind: 'BlockStatement',
      statements: expr.statements,
      span: expr.span,
    };
    return this.checkBlockStatement(fakeBlock, types);
  }

  /**
   * Check an if expression
   */
  private checkIfExpression(
    expr: AST.IfExpression,
    types: Map<AST.BaseNode, T.Type>
  ): T.Type {
    const condType = this.checkExpression(expr.condition, types);
    this.unify(condType, T.BOOLEAN_TYPE, expr.condition.span);

    const conseqType = this.checkBlockStatement(expr.consequent, types);

    let altType: T.Type;
    if (expr.alternate.kind === 'BlockStatement') {
      altType = this.checkBlockStatement(expr.alternate, types);
    } else {
      altType = this.checkIfExpression(expr.alternate, types);
    }

    return T.createUnion([conseqType, altType]);
  }

  /**
   * Resolve a type annotation to an internal type
   */
  private resolveTypeAnnotation(annotation: AST.TypeAnnotation): T.Type {
    switch (annotation.kind) {
      case 'TypeReference': {
        const name = annotation.name.kind === 'Identifier'
          ? annotation.name.name
          : this.flattenQualifiedName(annotation.name);

        // Check for built-in types
        const builtin = this.env.lookupType(name);
        if (builtin) {
          if (annotation.typeArguments && annotation.typeArguments.length > 0) {
            // Handle generic types
            const typeArgs = annotation.typeArguments.map((a) => this.resolveTypeAnnotation(a));
            if (name === 'Array' && typeArgs.length === 1) {
              return T.createArray(typeArgs[0]!);
            }
          }
          return builtin;
        }

        // Type variable or unknown type
        return T.createTypeVar(name);
      }

      case 'FunctionType': {
        const params = annotation.parameters.map((p) => ({
          name: p.name?.name ?? '',
          type: this.resolveTypeAnnotation(p.type),
          optional: p.optional,
        }));
        const returnType = this.resolveTypeAnnotation(annotation.returnType);
        return T.createFunction(params, returnType);
      }

      case 'ObjectType': {
        const props = new Map<string, T.PropertyInfo>();
        for (const prop of annotation.properties) {
          const name = prop.name.kind === 'Identifier' ? prop.name.name : prop.name.value;
          props.set(name, {
            type: this.resolveTypeAnnotation(prop.type),
            optional: prop.optional,
            readonly: prop.readonly,
          });
        }
        return T.createObject(props);
      }

      case 'ArrayType':
        return T.createArray(this.resolveTypeAnnotation(annotation.elementType));

      case 'TupleType':
        return T.createTuple(annotation.elements.map((e) => this.resolveTypeAnnotation(e)));

      case 'UnionType':
        return T.createUnion(annotation.types.map((t) => this.resolveTypeAnnotation(t)));

      case 'LiteralType':
        // Literal types become their primitive type
        switch (annotation.value.kind) {
          case 'NumberLiteral':
            return T.NUMBER_TYPE;
          case 'StringLiteral':
            return T.STRING_TYPE;
          case 'BooleanLiteral':
            return T.BOOLEAN_TYPE;
        }
        break;

      case 'EffectType':
        return T.createEffect(
          this.resolveTypeAnnotation(annotation.successType),
          annotation.errorType ? this.resolveTypeAnnotation(annotation.errorType) : undefined,
          annotation.requirementType ? this.resolveTypeAnnotation(annotation.requirementType) : undefined
        );
    }

    return T.UNKNOWN_TYPE;
  }

  private flattenQualifiedName(name: AST.QualifiedName): string {
    const left = name.left.kind === 'Identifier'
      ? name.left.name
      : this.flattenQualifiedName(name.left);
    return `${left}.${name.right.name}`;
  }

  /**
   * Unify two types
   */
  private unify(a: T.Type, b: T.Type, span: Span): void {
    const aApplied = this.substitution.apply(a);
    const bApplied = this.substitution.apply(b);

    if (T.typesEqual(aApplied, bApplied)) return;

    // Type variable unification
    if (aApplied.kind === 'TypeVariable') {
      this.bindTypeVar(aApplied, bApplied, span);
      return;
    }
    if (bApplied.kind === 'TypeVariable') {
      this.bindTypeVar(bApplied, aApplied, span);
      return;
    }

    // Unknown type unification
    if (aApplied.kind === 'Unknown' || bApplied.kind === 'Unknown') return;

    // Never type unification
    if (aApplied.kind === 'Never') return;
    if (bApplied.kind === 'Never') return;

    // Same kind unification
    if (aApplied.kind !== bApplied.kind) {
      // Check if assignable (for unions)
      if (!T.isAssignableTo(aApplied, bApplied)) {
        this.errors.push(new TypeError(
          `Type '${T.typeToString(aApplied)}' is not assignable to type '${T.typeToString(bApplied)}'`,
          span
        ));
      }
      return;
    }

    switch (aApplied.kind) {
      case 'Function': {
        const bFunc = bApplied as T.FunctionType;
        if (aApplied.parameters.length !== bFunc.parameters.length) {
          this.errors.push(new TypeError(
            `Function parameter count mismatch`,
            span
          ));
          return;
        }
        for (let i = 0; i < aApplied.parameters.length; i++) {
          this.unify(aApplied.parameters[i]!.type, bFunc.parameters[i]!.type, span);
        }
        this.unify(aApplied.returnType, bFunc.returnType, span);
        break;
      }

      case 'Array':
        this.unify(aApplied.elementType, (bApplied as T.ArrayType).elementType, span);
        break;

      case 'Tuple': {
        const bTuple = bApplied as T.TupleType;
        if (aApplied.elements.length !== bTuple.elements.length) {
          this.errors.push(new TypeError(
            `Tuple length mismatch`,
            span
          ));
          return;
        }
        for (let i = 0; i < aApplied.elements.length; i++) {
          this.unify(aApplied.elements[i]!, bTuple.elements[i]!, span);
        }
        break;
      }

      case 'Object': {
        const bObj = bApplied as T.ObjectType;
        for (const [key, aProp] of aApplied.properties) {
          const bProp = bObj.properties.get(key);
          if (bProp) {
            this.unify(aProp.type, bProp.type, span);
          }
        }
        break;
      }

      case 'Effect': {
        const bEffect = bApplied as T.EffectType;
        this.unify(aApplied.successType, bEffect.successType, span);
        if (aApplied.errorType && bEffect.errorType) {
          this.unify(aApplied.errorType, bEffect.errorType, span);
        }
        break;
      }

      case 'Primitive':
        if (aApplied.name !== (bApplied as T.PrimitiveType).name) {
          this.errors.push(new TypeError(
            `Type '${T.typeToString(aApplied)}' is not assignable to type '${T.typeToString(bApplied)}'`,
            span
          ));
        }
        break;
    }
  }

  /**
   * Bind a type variable to a type
   */
  private bindTypeVar(tv: T.TypeVariable, type: T.Type, span: Span): void {
    // Occurs check
    if (T.freeTypeVars(type).has(tv.id)) {
      this.errors.push(new TypeError(
        `Infinite type: ${tv.name} occurs in ${T.typeToString(type)}`,
        span
      ));
      return;
    }

    this.substitution.set(tv.id, type);
  }

  /**
   * Find the common type for a list of types
   */
  private findCommonType(types: T.Type[], span: Span): T.Type {
    if (types.length === 0) return T.createTypeVar();
    if (types.length === 1) return types[0]!;

    let common = types[0]!;
    for (let i = 1; i < types.length; i++) {
      this.unify(common, types[i]!, span);
      common = this.substitution.apply(common);
    }

    return common;
  }
}

/**
 * Type check a program
 */
export function typeCheck(program: AST.Program): { errors: TypeError[]; types: Map<AST.BaseNode, T.Type> } {
  const checker = new TypeChecker();
  return checker.check(program);
}
