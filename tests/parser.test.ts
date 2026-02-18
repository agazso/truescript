import { describe, it, expect } from 'vitest';
import { parse } from '../packages/compiler/src/parser/index.js';

describe('Parser', () => {
  it('should parse variable declarations', () => {
    const ast = parse('const x = 42');

    expect(ast.statements.length).toBe(1);
    expect(ast.statements[0]!.kind).toBe('VariableDeclaration');

    const decl = ast.statements[0] as any;
    expect(decl.isConst).toBe(true);
    expect(decl.name.name).toBe('x');
    expect(decl.initializer.kind).toBe('NumberLiteral');
    expect(decl.initializer.value).toBe(42);
  });

  it('should parse function declarations', () => {
    const ast = parse('function add(a: Number, b: Number): Number { return a + b }');

    expect(ast.statements.length).toBe(1);
    expect(ast.statements[0]!.kind).toBe('FunctionDeclaration');

    const fn = ast.statements[0] as any;
    expect(fn.name.name).toBe('add');
    expect(fn.parameters.length).toBe(2);
    expect(fn.parameters[0].name.name).toBe('a');
    expect(fn.parameters[1].name.name).toBe('b');
  });

  it('should parse functions with Effect return type', () => {
    const ast = parse('function main(): Effect<undefined> { return undefined }');

    expect(ast.statements.length).toBe(1);
    const fn = ast.statements[0] as any;
    expect(fn.kind).toBe('FunctionDeclaration');
    expect(fn.returnType.kind).toBe('EffectType');
  });

  it('should parse binary expressions', () => {
    const ast = parse('const x = 1 + 2 * 3');

    const decl = ast.statements[0] as any;
    const expr = decl.initializer;

    // Should be 1 + (2 * 3) due to precedence
    expect(expr.kind).toBe('BinaryExpression');
    expect(expr.operator).toBe('+');
    expect(expr.left.value).toBe(1);
    expect(expr.right.kind).toBe('BinaryExpression');
    expect(expr.right.operator).toBe('*');
  });

  it('should parse if statements', () => {
    const ast = parse('if (x === 1) { return true } else { return false }');

    expect(ast.statements[0]!.kind).toBe('IfStatement');
    const ifStmt = ast.statements[0] as any;
    expect(ifStmt.condition.kind).toBe('BinaryExpression');
    expect(ifStmt.condition.operator).toBe('===');
    expect(ifStmt.consequent.kind).toBe('BlockStatement');
    expect(ifStmt.alternate.kind).toBe('BlockStatement');
  });

  it('should parse array literals', () => {
    const ast = parse('const arr = [1, 2, 3]');

    const decl = ast.statements[0] as any;
    expect(decl.initializer.kind).toBe('ArrayLiteral');
    expect(decl.initializer.elements.length).toBe(3);
  });

  it('should parse object literals', () => {
    const ast = parse('const obj = { x: 1, y: 2 }');

    const decl = ast.statements[0] as any;
    expect(decl.initializer.kind).toBe('ObjectLiteral');
    expect(decl.initializer.properties.length).toBe(2);
  });

  it('should parse type declarations', () => {
    const ast = parse('type Point = { x: Number, y: Number }');

    expect(ast.statements[0]!.kind).toBe('TypeDeclaration');
    const typeDecl = ast.statements[0] as any;
    expect(typeDecl.name.name).toBe('Point');
    expect(typeDecl.type.kind).toBe('ObjectType');
  });

  it('should parse union types', () => {
    const ast = parse('type MaybeNumber = Number | undefined');

    const typeDecl = ast.statements[0] as any;
    expect(typeDecl.type.kind).toBe('UnionType');
    expect(typeDecl.type.types.length).toBe(2);
  });

  it('should parse await expressions', () => {
    const ast = parse('function main(): Effect<undefined> { await Console.log("hi") }');

    const fn = ast.statements[0] as any;
    const exprStmt = fn.body.statements[0];
    expect(exprStmt.expression.kind).toBe('AwaitExpression');
  });

  it('should parse arrow functions', () => {
    const ast = parse('const add = (a: Number, b: Number): Number => a + b');

    const decl = ast.statements[0] as any;
    expect(decl.initializer.kind).toBe('ArrowFunction');
    expect(decl.initializer.parameters.length).toBe(2);
  });

  it('should parse call expressions', () => {
    const ast = parse('const result = add(1, 2)');

    const decl = ast.statements[0] as any;
    expect(decl.initializer.kind).toBe('CallExpression');
    expect(decl.initializer.arguments.length).toBe(2);
  });

  it('should parse member expressions', () => {
    const ast = parse('const x = obj.foo.bar');

    const decl = ast.statements[0] as any;
    expect(decl.initializer.kind).toBe('MemberExpression');
  });

  it('should parse for..of loops', () => {
    const ast = parse('for (item of items) { x = item }');

    expect(ast.statements[0]!.kind).toBe('ForStatement');
    const forStmt = ast.statements[0] as any;
    expect(forStmt.variable.name).toBe('item');
  });

  it('should parse conditional expressions', () => {
    const ast = parse('const x = a ? b : c');

    const decl = ast.statements[0] as any;
    expect(decl.initializer.kind).toBe('ConditionalExpression');
  });

  it('should parse import declarations', () => {
    const ast = parse('import { Effect, Console } from "@truescript/runtime"');

    expect(ast.statements[0]!.kind).toBe('ImportDeclaration');
    const imp = ast.statements[0] as any;
    expect(imp.specifiers.length).toBe(2);
    expect(imp.source.value).toBe('@truescript/runtime');
  });

  it('should parse export declarations', () => {
    const ast = parse('export const x = 42');

    expect(ast.statements[0]!.kind).toBe('ExportDeclaration');
    const exp = ast.statements[0] as any;
    expect(exp.declaration.kind).toBe('VariableDeclaration');
  });
});
