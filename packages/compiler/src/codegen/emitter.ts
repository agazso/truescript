import * as AST from '../ast/nodes.js';

/**
 * Check if a return type annotation indicates an effectful function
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
 * Code generator options
 */
export interface EmitterOptions {
  indent?: string;
  includeSourceMap?: boolean;
  runtimeImport?: string;
}

const DEFAULT_OPTIONS: Required<EmitterOptions> = {
  indent: '  ',
  includeSourceMap: false,
  runtimeImport: '@truescript/runtime',
};

/**
 * TypeScript code emitter
 */
export class Emitter {
  private options: Required<EmitterOptions>;
  private output: string[] = [];
  private indentLevel: number = 0;
  private needsRuntimeImport: boolean = false;
  private runtimeImports: Set<string> = new Set();

  constructor(options: EmitterOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Emit TypeScript code from a program AST
   */
  emit(program: AST.Program): string {
    this.output = [];
    this.indentLevel = 0;
    this.needsRuntimeImport = false;
    this.runtimeImports.clear();

    // First pass: collect runtime imports needed
    this.collectRuntimeImports(program);

    // Emit runtime import if needed
    if (this.runtimeImports.size > 0) {
      const imports = Array.from(this.runtimeImports).sort().join(', ');
      this.writeLine(`import { ${imports} } from '${this.options.runtimeImport}';`);
      this.writeLine('');
    }

    // Emit statements
    for (const stmt of program.statements) {
      this.emitStatement(stmt);
    }

    return this.output.join('\n');
  }

  /**
   * Collect runtime imports needed
   */
  private collectRuntimeImports(program: AST.Program): void {
    this.visitNode(program, (node) => {
      // Check for Effect types
      if (node.kind === 'EffectType') {
        this.runtimeImports.add('Effect');
      }

      // Check for await expressions
      if (node.kind === 'AwaitExpression') {
        this.runtimeImports.add('Effect');
      }

      // Check for effectful functions (determined by Effect return type)
      if (node.kind === 'FunctionDeclaration' || node.kind === 'ArrowFunction') {
        const fn = node as AST.FunctionDeclaration | AST.ArrowFunction;
        if (isEffectReturnType(fn.returnType)) {
          this.runtimeImports.add('Effect');
        }
      }

      // Check for do expressions
      if (node.kind === 'DoExpression') {
        this.runtimeImports.add('Effect');
      }

      // Check for effect service calls
      if (node.kind === 'MemberExpression') {
        const member = node as AST.MemberExpression;
        if (member.object.kind === 'Identifier') {
          const name = member.object.name;
          if (['Console', 'Http', 'File', 'Random', 'Clock', 'String', 'Number', 'FileSystem'].includes(name)) {
            this.runtimeImports.add(name);
          }
        }
      }
    });
  }

  /**
   * Visit all nodes in the AST
   */
  private visitNode(node: AST.BaseNode, visitor: (node: AST.BaseNode) => void): void {
    visitor(node);

    // Visit children based on node kind
    switch (node.kind) {
      case 'Program':
        for (const stmt of (node as AST.Program).statements) {
          this.visitNode(stmt, visitor);
        }
        break;

      case 'VariableDeclaration': {
        const decl = node as AST.VariableDeclaration;
        if (decl.initializer) this.visitNode(decl.initializer, visitor);
        if (decl.typeAnnotation) this.visitNode(decl.typeAnnotation, visitor);
        break;
      }

      case 'FunctionDeclaration': {
        const fn = node as AST.FunctionDeclaration;
        if (fn.returnType) this.visitNode(fn.returnType, visitor);
        this.visitNode(fn.body, visitor);
        break;
      }

      case 'BlockStatement':
        for (const stmt of (node as AST.BlockStatement).statements) {
          this.visitNode(stmt, visitor);
        }
        break;

      case 'ExpressionStatement':
        this.visitNode((node as AST.ExpressionStatement).expression, visitor);
        break;

      case 'ReturnStatement': {
        const ret = node as AST.ReturnStatement;
        if (ret.argument) this.visitNode(ret.argument, visitor);
        break;
      }

      case 'BreakStatement': {
        const brk = node as AST.BreakStatement;
        if (brk.argument) this.visitNode(brk.argument, visitor);
        break;
      }

      case 'IfStatement': {
        const ifStmt = node as AST.IfStatement;
        this.visitNode(ifStmt.condition, visitor);
        this.visitNode(ifStmt.consequent, visitor);
        if (ifStmt.alternate) this.visitNode(ifStmt.alternate, visitor);
        break;
      }

      case 'BinaryExpression': {
        const bin = node as AST.BinaryExpression;
        this.visitNode(bin.left, visitor);
        this.visitNode(bin.right, visitor);
        break;
      }

      case 'CallExpression': {
        const call = node as AST.CallExpression;
        this.visitNode(call.callee, visitor);
        for (const arg of call.arguments) {
          this.visitNode(arg, visitor);
        }
        break;
      }

      case 'MemberExpression': {
        const member = node as AST.MemberExpression;
        this.visitNode(member.object, visitor);
        break;
      }

      case 'ArrowFunction': {
        const arrow = node as AST.ArrowFunction;
        this.visitNode(arrow.body, visitor);
        break;
      }

      case 'AwaitExpression':
        this.visitNode((node as AST.AwaitExpression).argument, visitor);
        break;

      case 'DoExpression': {
        const doExpr = node as AST.DoExpression;
        for (const binding of doExpr.bindings) {
          this.visitNode(binding.value, visitor);
        }
        this.visitNode(doExpr.body, visitor);
        break;
      }

      case 'ExportDeclaration': {
        const exp = node as AST.ExportDeclaration;
        if (exp.declaration) this.visitNode(exp.declaration, visitor);
        break;
      }

      case 'EffectType':
        // Type annotations don't need child visits for import collection
        break;

      case 'BlockExpression': {
        const blockExpr = node as AST.BlockExpression;
        for (const stmt of blockExpr.statements) {
          this.visitNode(stmt, visitor);
        }
        break;
      }

      case 'IfExpression': {
        const ifExpr = node as AST.IfExpression;
        this.visitNode(ifExpr.condition, visitor);
        this.visitNode(ifExpr.consequent, visitor);
        this.visitNode(ifExpr.alternate, visitor);
        break;
      }
    }
  }

  /**
   * Write a line with current indentation
   */
  private writeLine(line: string): void {
    if (line === '') {
      this.output.push('');
    } else {
      this.output.push(this.indent() + line);
    }
  }

  /**
   * Write without newline
   */
  private write(text: string): void {
    if (this.output.length === 0) {
      this.output.push('');
    }
    this.output[this.output.length - 1] += text;
  }

  /**
   * Get current indentation
   */
  private indent(): string {
    return this.options.indent.repeat(this.indentLevel);
  }

  /**
   * Increase indentation
   */
  private pushIndent(): void {
    this.indentLevel++;
  }

  /**
   * Decrease indentation
   */
  private popIndent(): void {
    this.indentLevel--;
  }

  /**
   * Emit a statement
   */
  private emitStatement(stmt: AST.Statement): void {
    switch (stmt.kind) {
      case 'VariableDeclaration':
        this.emitVariableDeclaration(stmt);
        break;

      case 'FunctionDeclaration':
        this.emitFunctionDeclaration(stmt);
        break;

      case 'TypeDeclaration':
        this.emitTypeDeclaration(stmt);
        break;

      case 'ExpressionStatement':
        this.writeLine(this.emitExpression(stmt.expression) + ';');
        break;

      case 'ReturnStatement':
        if (stmt.argument) {
          this.writeLine(`return ${this.emitExpression(stmt.argument)};`);
        } else {
          this.writeLine('return;');
        }
        break;

      case 'BreakStatement':
        // break <expr> compiles to return <expr>
        if (stmt.argument) {
          this.writeLine(`return ${this.emitExpression(stmt.argument)};`);
        } else {
          this.writeLine('return;');
        }
        break;

      case 'IfStatement':
        this.emitIfStatement(stmt);
        break;

      case 'WhileStatement':
        this.emitWhileStatement(stmt);
        break;

      case 'ForStatement':
        this.emitForStatement(stmt);
        break;

      case 'BlockStatement':
        this.emitBlockStatement(stmt);
        break;

      case 'ImportDeclaration':
        this.emitImportDeclaration(stmt);
        break;

      case 'ExportDeclaration':
        this.emitExportDeclaration(stmt);
        break;
    }
  }

  /**
   * Emit a variable declaration
   */
  private emitVariableDeclaration(decl: AST.VariableDeclaration): void {
    const keyword = decl.isConst ? 'const' : 'let';
    let line = `${keyword} ${decl.name.name}`;

    if (decl.typeAnnotation) {
      line += `: ${this.emitTypeAnnotation(decl.typeAnnotation)}`;
    }

    if (decl.initializer) {
      line += ` = ${this.emitExpression(decl.initializer)}`;
    }

    this.writeLine(line + ';');
  }

  /**
   * Emit a function declaration
   */
  private emitFunctionDeclaration(decl: AST.FunctionDeclaration): void {
    const params = decl.parameters
      .map((p) => this.emitParameter(p))
      .join(', ');

    let returnType = '';
    if (decl.returnType) {
      returnType = `: ${this.emitTypeAnnotation(decl.returnType)}`;
    }

    const typeParams = decl.typeParameters
      ? `<${decl.typeParameters.map((p) => p.name.name).join(', ')}>`
      : '';

    if (isEffectReturnType(decl.returnType)) {
      // Effectful functions (with Effect return type) use Effect.gen
      this.writeLine(`export const ${decl.name.name} = ${typeParams}(${params})${returnType} =>`);
      this.pushIndent();
      this.writeLine('Effect.gen(function* () {');
      this.pushIndent();
      this.emitBlockBody(decl.body, true);
      this.popIndent();
      this.writeLine('});');
      this.popIndent();
    } else {
      // Pure functions become regular arrow functions
      this.writeLine(`export const ${decl.name.name} = ${typeParams}(${params})${returnType} => {`);
      this.pushIndent();
      this.emitBlockBody(decl.body, true);
      this.popIndent();
      this.writeLine('};');
    }

    this.writeLine('');
  }

  /**
   * Emit a type declaration
   */
  private emitTypeDeclaration(decl: AST.TypeDeclaration): void {
    const typeParams = decl.typeParameters
      ? `<${decl.typeParameters.map((p) => p.name.name).join(', ')}>`
      : '';

    this.writeLine(`export type ${decl.name.name}${typeParams} = ${this.emitTypeAnnotation(decl.type)};`);
    this.writeLine('');
  }

  /**
   * Emit an if statement
   */
  private emitIfStatement(stmt: AST.IfStatement): void {
    this.writeLine(`if (${this.emitExpression(stmt.condition)}) {`);
    this.pushIndent();
    this.emitBlockBody(stmt.consequent);
    this.popIndent();

    if (stmt.alternate) {
      if (stmt.alternate.kind === 'IfStatement') {
        this.write('} else ');
        this.emitIfStatement(stmt.alternate);
        return;
      } else {
        this.writeLine('} else {');
        this.pushIndent();
        this.emitBlockBody(stmt.alternate);
        this.popIndent();
      }
    }

    this.writeLine('}');
  }

  /**
   * Emit a while statement
   */
  private emitWhileStatement(stmt: AST.WhileStatement): void {
    this.writeLine(`while (${this.emitExpression(stmt.condition)}) {`);
    this.pushIndent();
    this.emitBlockBody(stmt.body);
    this.popIndent();
    this.writeLine('}');
  }

  /**
   * Emit a for statement
   */
  private emitForStatement(stmt: AST.ForStatement): void {
    this.writeLine(`for (const ${stmt.variable.name} of ${this.emitExpression(stmt.iterable)}) {`);
    this.pushIndent();
    this.emitBlockBody(stmt.body);
    this.popIndent();
    this.writeLine('}');
  }

  /**
   * Emit a block statement
   */
  private emitBlockStatement(stmt: AST.BlockStatement): void {
    this.writeLine('{');
    this.pushIndent();
    this.emitBlockBody(stmt);
    this.popIndent();
    this.writeLine('}');
  }

  /**
   * Check if a block needs an implicit return
   */
  private needsImplicitReturn(block: AST.BlockStatement): boolean {
    if (block.statements.length === 0) return false;
    const lastStmt = block.statements[block.statements.length - 1]!;
    return lastStmt.kind !== 'ReturnStatement';
  }

  /**
   * Emit the body of a block
   */
  private emitBlockBody(block: AST.BlockStatement, addImplicitReturn: boolean = false): void {
    for (let i = 0; i < block.statements.length; i++) {
      const stmt = block.statements[i]!;
      const isLast = i === block.statements.length - 1;

      if (isLast && addImplicitReturn && stmt.kind !== 'ReturnStatement' && stmt.kind !== 'BreakStatement') {
        this.emitStatementWithReturn(stmt);
      } else {
        this.emitStatement(stmt);
      }
    }

    // Handle empty blocks with implicit return
    if (block.statements.length === 0 && addImplicitReturn) {
      this.writeLine('return undefined;');
    }
  }

  /**
   * Emit a statement with implicit return
   */
  private emitStatementWithReturn(stmt: AST.Statement): void {
    switch (stmt.kind) {
      case 'ExpressionStatement':
        this.writeLine(`return ${this.emitExpression(stmt.expression)};`);
        break;
      case 'VariableDeclaration':
        this.emitVariableDeclaration(stmt);
        this.writeLine(`return ${stmt.name.name};`);
        break;
      case 'IfStatement':
        this.emitIfStatementWithReturn(stmt);
        break;
      case 'BlockStatement':
        this.emitBlockBody(stmt, true);
        break;
      case 'ReturnStatement':
      case 'BreakStatement':
        // Already returns, emit as normal
        this.emitStatement(stmt);
        break;
      default:
        this.emitStatement(stmt);
        this.writeLine('return undefined;');
    }
  }

  /**
   * Emit an if statement with implicit return in all branches
   */
  private emitIfStatementWithReturn(stmt: AST.IfStatement): void {
    this.writeLine(`if (${this.emitExpression(stmt.condition)}) {`);
    this.pushIndent();
    this.emitBlockBody(stmt.consequent, true);
    this.popIndent();

    if (stmt.alternate) {
      if (stmt.alternate.kind === 'IfStatement') {
        this.write('} else ');
        this.emitIfStatementWithReturn(stmt.alternate);
        return;
      } else {
        this.writeLine('} else {');
        this.pushIndent();
        this.emitBlockBody(stmt.alternate, true);
        this.popIndent();
      }
    } else {
      this.writeLine('} else {');
      this.pushIndent();
      this.writeLine('return undefined;');
      this.popIndent();
    }
    this.writeLine('}');
  }

  /**
   * Emit an import declaration
   */
  private emitImportDeclaration(decl: AST.ImportDeclaration): void {
    const specifiers = decl.specifiers
      .map((s) => {
        if (s.imported.name === s.local.name) {
          return s.imported.name;
        }
        return `${s.imported.name} as ${s.local.name}`;
      })
      .join(', ');

    this.writeLine(`import { ${specifiers} } from '${decl.source.value}';`);
  }

  /**
   * Emit an export declaration
   */
  private emitExportDeclaration(decl: AST.ExportDeclaration): void {
    if (decl.declaration) {
      // The declaration will emit its own 'export' keyword
      this.emitStatement(decl.declaration);
    } else if (decl.specifiers) {
      const specifiers = decl.specifiers
        .map((s) => {
          if (s.local.name === s.exported.name) {
            return s.local.name;
          }
          return `${s.local.name} as ${s.exported.name}`;
        })
        .join(', ');

      if (decl.source) {
        this.writeLine(`export { ${specifiers} } from '${decl.source.value}';`);
      } else {
        this.writeLine(`export { ${specifiers} };`);
      }
    }
  }

  /**
   * Emit an expression
   */
  private emitExpression(expr: AST.Expression): string {
    switch (expr.kind) {
      case 'Identifier':
        return expr.name;

      case 'NumberLiteral':
        return expr.raw;

      case 'StringLiteral':
        return JSON.stringify(expr.value);

      case 'BooleanLiteral':
        return expr.value ? 'true' : 'false';

      case 'UndefinedLiteral':
        return 'undefined';

      case 'ArrayLiteral':
        return `[${expr.elements.map((el) => {
          if (el.kind === 'SpreadElement') {
            return `...${this.emitExpression(el.argument)}`;
          }
          return this.emitExpression(el);
        }).join(', ')}]`;

      case 'ObjectLiteral':
        if (expr.properties.length === 0) {
          return '{}';
        }
        return `{ ${expr.properties.map((p) => {
          const key = p.key.kind === 'Identifier' ? p.key.name : JSON.stringify(p.key.value);
          if (p.shorthand) {
            return key;
          }
          return `${key}: ${this.emitExpression(p.value)}`;
        }).join(', ')} }`;

      case 'BinaryExpression':
        return `(${this.emitExpression(expr.left)} ${expr.operator} ${this.emitExpression(expr.right)})`;

      case 'UnaryExpression':
        if (expr.prefix) {
          return `${expr.operator}${this.emitExpression(expr.argument)}`;
        }
        return `${this.emitExpression(expr.argument)}${expr.operator}`;

      case 'CallExpression':
        return this.emitCallExpression(expr);

      case 'MemberExpression':
        return `${this.emitExpression(expr.object)}.${expr.property.name}`;

      case 'IndexExpression':
        return `${this.emitExpression(expr.object)}[${this.emitExpression(expr.index)}]`;

      case 'ArrowFunction':
        return this.emitArrowFunction(expr);

      case 'ConditionalExpression':
        return `(${this.emitExpression(expr.condition)} ? ${this.emitExpression(expr.consequent)} : ${this.emitExpression(expr.alternate)})`;

      case 'AwaitExpression':
        return `yield* ${this.emitExpression(expr.argument)}`;

      case 'DoExpression':
        return this.emitDoExpression(expr);

      case 'MatchExpression':
        return this.emitMatchExpression(expr);

      case 'AssignmentExpression':
        return this.emitAssignmentExpression(expr);

      case 'BlockExpression':
        return this.emitBlockExpression(expr);

      case 'IfExpression':
        return this.emitIfExpression(expr);
    }
  }

  /**
   * Emit a block expression (compiles to IIFE)
   */
  private emitBlockExpression(expr: AST.BlockExpression): string {
    if (expr.statements.length === 0) {
      return '(() => undefined)()';
    }

    const lines: string[] = [];
    for (let i = 0; i < expr.statements.length; i++) {
      const stmt = expr.statements[i]!;
      const isLast = i === expr.statements.length - 1;

      if (isLast) {
        lines.push(this.emitStatementWithReturnInline(stmt));
      } else {
        lines.push(this.emitStatementInline(stmt));
      }
    }

    return `(() => { ${lines.join(' ')} })()`;
  }

  /**
   * Emit a statement inline (for block expressions)
   */
  private emitStatementInline(stmt: AST.Statement): string {
    switch (stmt.kind) {
      case 'ExpressionStatement':
        return this.emitExpression(stmt.expression) + ';';
      case 'VariableDeclaration': {
        const keyword = stmt.isConst ? 'const' : 'let';
        let line = `${keyword} ${stmt.name.name}`;
        if (stmt.typeAnnotation) {
          line += `: ${this.emitTypeAnnotation(stmt.typeAnnotation)}`;
        }
        if (stmt.initializer) {
          line += ` = ${this.emitExpression(stmt.initializer)}`;
        }
        return line + ';';
      }
      case 'ReturnStatement':
        if (stmt.argument) {
          return `return ${this.emitExpression(stmt.argument)};`;
        }
        return 'return;';
      case 'BreakStatement':
        if (stmt.argument) {
          return `return ${this.emitExpression(stmt.argument)};`;
        }
        return 'return;';
      case 'IfStatement':
        return this.emitIfStatementInline(stmt);
      default:
        return '';
    }
  }

  /**
   * Emit an if statement inline (for block expressions)
   */
  private emitIfStatementInline(stmt: AST.IfStatement): string {
    const condition = this.emitExpression(stmt.condition);
    const conseqBody = this.emitBlockBodyInline(stmt.consequent);

    if (stmt.alternate) {
      if (stmt.alternate.kind === 'IfStatement') {
        return `if (${condition}) { ${conseqBody} } else ${this.emitIfStatementInline(stmt.alternate)}`;
      } else {
        const altBody = this.emitBlockBodyInline(stmt.alternate);
        return `if (${condition}) { ${conseqBody} } else { ${altBody} }`;
      }
    }

    return `if (${condition}) { ${conseqBody} }`;
  }

  /**
   * Emit a statement with implicit return inline (for block expressions)
   */
  private emitStatementWithReturnInline(stmt: AST.Statement): string {
    switch (stmt.kind) {
      case 'ExpressionStatement':
        return `return ${this.emitExpression(stmt.expression)};`;
      case 'VariableDeclaration': {
        const keyword = stmt.isConst ? 'const' : 'let';
        let line = `${keyword} ${stmt.name.name}`;
        if (stmt.typeAnnotation) {
          line += `: ${this.emitTypeAnnotation(stmt.typeAnnotation)}`;
        }
        if (stmt.initializer) {
          line += ` = ${this.emitExpression(stmt.initializer)}`;
        }
        return `${line}; return ${stmt.name.name};`;
      }
      case 'ReturnStatement':
        if (stmt.argument) {
          return `return ${this.emitExpression(stmt.argument)};`;
        }
        return 'return undefined;';
      case 'BreakStatement':
        if (stmt.argument) {
          return `return ${this.emitExpression(stmt.argument)};`;
        }
        return 'return undefined;';
      case 'IfStatement':
        return this.emitIfStatementWithReturnInline(stmt);
      default:
        return 'return undefined;';
    }
  }

  /**
   * Emit an if statement with return inline
   */
  private emitIfStatementWithReturnInline(stmt: AST.IfStatement): string {
    const condition = this.emitExpression(stmt.condition);
    const conseqBody = this.emitBlockBodyInlineWithReturn(stmt.consequent);

    if (stmt.alternate) {
      if (stmt.alternate.kind === 'IfStatement') {
        return `if (${condition}) { ${conseqBody} } else ${this.emitIfStatementWithReturnInline(stmt.alternate)}`;
      } else {
        const altBody = this.emitBlockBodyInlineWithReturn(stmt.alternate);
        return `if (${condition}) { ${conseqBody} } else { ${altBody} }`;
      }
    } else {
      return `if (${condition}) { ${conseqBody} } else { return undefined; }`;
    }
  }

  /**
   * Emit block body inline with return
   */
  private emitBlockBodyInlineWithReturn(block: AST.BlockStatement): string {
    if (block.statements.length === 0) {
      return 'return undefined;';
    }

    const lines: string[] = [];
    for (let i = 0; i < block.statements.length; i++) {
      const stmt = block.statements[i]!;
      const isLast = i === block.statements.length - 1;

      if (isLast && stmt.kind !== 'ReturnStatement' && stmt.kind !== 'BreakStatement') {
        lines.push(this.emitStatementWithReturnInline(stmt));
      } else {
        lines.push(this.emitStatementInline(stmt));
      }
    }

    return lines.join(' ');
  }

  /**
   * Emit an if expression
   */
  private emitIfExpression(expr: AST.IfExpression): string {
    const condition = this.emitExpression(expr.condition);
    const conseqBody = this.emitBlockBodyInlineWithReturn(expr.consequent);

    let altBody: string;
    if (expr.alternate.kind === 'IfExpression') {
      altBody = this.emitIfExpression(expr.alternate);
      return `(() => { if (${condition}) { ${conseqBody} } else { return ${altBody}; } })()`;
    } else {
      altBody = this.emitBlockBodyInlineWithReturn(expr.alternate);
      return `(() => { if (${condition}) { ${conseqBody} } else { ${altBody} } })()`;
    }
  }

  /**
   * Emit a call expression
   */
  private emitCallExpression(expr: AST.CallExpression): string {
    const callee = this.emitExpression(expr.callee);
    const args = expr.arguments.map((a) => this.emitExpression(a)).join(', ');

    let typeArgs = '';
    if (expr.typeArguments && expr.typeArguments.length > 0) {
      typeArgs = `<${expr.typeArguments.map((t) => this.emitTypeAnnotation(t)).join(', ')}>`;
    }

    return `${callee}${typeArgs}(${args})`;
  }

  /**
   * Emit an arrow function
   */
  private emitArrowFunction(expr: AST.ArrowFunction): string {
    const params = expr.parameters.map((p) => this.emitParameter(p)).join(', ');

    let returnType = '';
    if (expr.returnType) {
      returnType = `: ${this.emitTypeAnnotation(expr.returnType)}`;
    }

    if (isEffectReturnType(expr.returnType)) {
      // Effectful arrow functions (with Effect return type) use Effect.gen
      if (expr.body.kind === 'BlockStatement') {
        return `(${params})${returnType} => Effect.gen(function* () { ${this.emitBlockBodyInlineWithReturn(expr.body)} })`;
      }
      return `(${params})${returnType} => Effect.gen(function* () { return ${this.emitExpression(expr.body)}; })`;
    }

    if (expr.body.kind === 'BlockStatement') {
      return `(${params})${returnType} => { ${this.emitBlockBodyInlineWithReturn(expr.body)} }`;
    }

    return `(${params})${returnType} => ${this.emitExpression(expr.body)}`;
  }

  /**
   * Emit block body inline
   */
  private emitBlockBodyInline(block: AST.BlockStatement): string {
    return block.statements.map((stmt) => {
      switch (stmt.kind) {
        case 'ReturnStatement':
          if (stmt.argument) {
            return `return ${this.emitExpression(stmt.argument)};`;
          }
          return 'return;';
        case 'BreakStatement':
          if (stmt.argument) {
            return `return ${this.emitExpression(stmt.argument)};`;
          }
          return 'return;';
        case 'ExpressionStatement':
          return this.emitExpression(stmt.expression) + ';';
        case 'VariableDeclaration':
          const keyword = stmt.isConst ? 'const' : 'let';
          let line = `${keyword} ${stmt.name.name}`;
          if (stmt.typeAnnotation) {
            line += `: ${this.emitTypeAnnotation(stmt.typeAnnotation)}`;
          }
          if (stmt.initializer) {
            line += ` = ${this.emitExpression(stmt.initializer)}`;
          }
          return line + ';';
        default:
          return '';
      }
    }).join(' ');
  }

  /**
   * Emit a do expression
   */
  private emitDoExpression(expr: AST.DoExpression): string {
    const bindings = expr.bindings.map((b) =>
      `const ${b.name.name} = yield* ${this.emitExpression(b.value)};`
    ).join(' ');

    return `Effect.gen(function* () { ${bindings} return ${this.emitExpression(expr.body)}; })`;
  }

  /**
   * Emit a match expression (compiles to switch or if-else chain)
   */
  private emitMatchExpression(expr: AST.MatchExpression): string {
    // Generate an IIFE with switch statement
    const discriminant = this.emitExpression(expr.discriminant);
    const tempVar = '_match';

    const cases = expr.cases.map((c) => {
      const pattern = c.pattern;
      const body = this.emitExpression(c.body);

      if (pattern.kind === 'WildcardPattern') {
        return `default: return ${body};`;
      }

      if (pattern.kind === 'LiteralPattern') {
        const value = pattern.value.kind === 'StringLiteral'
          ? JSON.stringify(pattern.value.value)
          : pattern.value.kind === 'NumberLiteral'
          ? pattern.value.raw
          : pattern.value.kind === 'BooleanLiteral'
          ? (pattern.value.value ? 'true' : 'false')
          : 'undefined';
        return `case ${value}: return ${body};`;
      }

      if (pattern.kind === 'Identifier') {
        return `default: { const ${pattern.name} = ${tempVar}; return ${body}; }`;
      }

      // For complex patterns, generate if-else
      return `default: return ${body};`;
    }).join(' ');

    return `((${tempVar}) => { switch (${tempVar}) { ${cases} } })(${discriminant})`;
  }

  /**
   * Emit an assignment expression
   */
  private emitAssignmentExpression(expr: AST.AssignmentExpression): string {
    let left: string;
    if (expr.left.kind === 'Identifier') {
      left = expr.left.name;
    } else if (expr.left.kind === 'MemberExpression') {
      left = `${this.emitExpression(expr.left.object)}.${expr.left.property.name}`;
    } else {
      left = `${this.emitExpression(expr.left.object)}[${this.emitExpression(expr.left.index)}]`;
    }

    return `${left} ${expr.operator} ${this.emitExpression(expr.right)}`;
  }

  /**
   * Emit a parameter
   */
  private emitParameter(param: AST.Parameter): string {
    let result = param.name.name;

    if (param.optional) {
      result += '?';
    }

    if (param.type) {
      result += `: ${this.emitTypeAnnotation(param.type)}`;
    }

    if (param.defaultValue) {
      result += ` = ${this.emitExpression(param.defaultValue)}`;
    }

    return result;
  }

  /**
   * Emit a type annotation
   */
  private emitTypeAnnotation(type: AST.TypeAnnotation): string {
    switch (type.kind) {
      case 'TypeReference': {
        const name = type.name.kind === 'Identifier'
          ? this.mapTypeName(type.name.name)
          : this.emitQualifiedName(type.name);

        if (type.typeArguments && type.typeArguments.length > 0) {
          return `${name}<${type.typeArguments.map((t) => this.emitTypeAnnotation(t)).join(', ')}>`;
        }
        return name;
      }

      case 'FunctionType': {
        const params = type.parameters
          .map((p) => {
            const name = p.name?.name ?? '_';
            const optional = p.optional ? '?' : '';
            return `${name}${optional}: ${this.emitTypeAnnotation(p.type)}`;
          })
          .join(', ');
        return `(${params}) => ${this.emitTypeAnnotation(type.returnType)}`;
      }

      case 'ObjectType': {
        const props = type.properties
          .map((p) => {
            const name = p.name.kind === 'Identifier' ? p.name.name : JSON.stringify(p.name.value);
            const optional = p.optional ? '?' : '';
            const readonly = p.readonly ? 'readonly ' : '';
            return `${readonly}${name}${optional}: ${this.emitTypeAnnotation(p.type)}`;
          })
          .join('; ');
        return `{ ${props} }`;
      }

      case 'ArrayType':
        return `${this.emitTypeAnnotation(type.elementType)}[]`;

      case 'TupleType':
        return `[${type.elements.map((t) => this.emitTypeAnnotation(t)).join(', ')}]`;

      case 'UnionType':
        return type.types.map((t) => this.emitTypeAnnotation(t)).join(' | ');

      case 'LiteralType':
        if (type.value.kind === 'StringLiteral') {
          return JSON.stringify(type.value.value);
        }
        if (type.value.kind === 'NumberLiteral') {
          return type.value.raw;
        }
        return type.value.value ? 'true' : 'false';

      case 'EffectType': {
        let result = `Effect<${this.emitTypeAnnotation(type.successType)}`;
        if (type.errorType) {
          result += `, ${this.emitTypeAnnotation(type.errorType)}`;
          if (type.requirementType) {
            result += `, ${this.emitTypeAnnotation(type.requirementType)}`;
          }
        }
        return result + '>';
      }
    }
  }

  /**
   * Map Truescript type names to TypeScript
   */
  private mapTypeName(name: string): string {
    switch (name) {
      case 'Number':
        return 'number';
      case 'String':
        return 'string';
      case 'Boolean':
        return 'boolean';
      case 'Undefined':
        return 'undefined';
      default:
        return name;
    }
  }

  /**
   * Emit a qualified name
   */
  private emitQualifiedName(name: AST.QualifiedName): string {
    const left = name.left.kind === 'Identifier'
      ? name.left.name
      : this.emitQualifiedName(name.left);
    return `${left}.${name.right.name}`;
  }
}

/**
 * Emit TypeScript code from a program
 */
export function emit(program: AST.Program, options?: EmitterOptions): string {
  const emitter = new Emitter(options);
  return emitter.emit(program);
}
