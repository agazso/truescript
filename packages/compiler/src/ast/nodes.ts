import { Span } from '../lexer/token.js';

/**
 * Base interface for all AST nodes
 */
export interface BaseNode {
  kind: string;
  span: Span;
}

// ============================================================================
// Program and Module Level
// ============================================================================

export interface Program extends BaseNode {
  kind: 'Program';
  statements: Statement[];
}

// ============================================================================
// Statements
// ============================================================================

export type Statement =
  | VariableDeclaration
  | FunctionDeclaration
  | TypeDeclaration
  | ExpressionStatement
  | ReturnStatement
  | BreakStatement
  | IfStatement
  | WhileStatement
  | ForStatement
  | ImportDeclaration
  | ExportDeclaration
  | BlockStatement;

export interface VariableDeclaration extends BaseNode {
  kind: 'VariableDeclaration';
  isConst: boolean;
  name: Identifier;
  typeAnnotation?: TypeAnnotation;
  initializer?: Expression;
}

export interface FunctionDeclaration extends BaseNode {
  kind: 'FunctionDeclaration';
  name: Identifier;
  typeParameters?: TypeParameter[];
  parameters: Parameter[];
  returnType?: TypeAnnotation;
  body: BlockStatement;
}

export interface TypeDeclaration extends BaseNode {
  kind: 'TypeDeclaration';
  name: Identifier;
  isDistinct: boolean;
  typeParameters?: TypeParameter[];
  type: TypeAnnotation;
}

export interface ExpressionStatement extends BaseNode {
  kind: 'ExpressionStatement';
  expression: Expression;
}

export interface ReturnStatement extends BaseNode {
  kind: 'ReturnStatement';
  argument?: Expression;
}

export interface BreakStatement extends BaseNode {
  kind: 'BreakStatement';
  argument?: Expression;
}

export interface IfStatement extends BaseNode {
  kind: 'IfStatement';
  condition: Expression;
  consequent: BlockStatement;
  alternate?: BlockStatement | IfStatement;
}

export interface WhileStatement extends BaseNode {
  kind: 'WhileStatement';
  condition: Expression;
  body: BlockStatement;
}

export interface ForStatement extends BaseNode {
  kind: 'ForStatement';
  variable: Identifier;
  iterable: Expression;
  body: BlockStatement;
}

export interface BlockStatement extends BaseNode {
  kind: 'BlockStatement';
  statements: Statement[];
}

export interface ImportDeclaration extends BaseNode {
  kind: 'ImportDeclaration';
  specifiers: ImportSpecifier[];
  source: StringLiteral;
}

export interface ImportSpecifier extends BaseNode {
  kind: 'ImportSpecifier';
  imported: Identifier;
  local: Identifier;
}

export interface ExportDeclaration extends BaseNode {
  kind: 'ExportDeclaration';
  declaration?: Statement;
  specifiers?: ExportSpecifier[];
  source?: StringLiteral;
}

export interface ExportSpecifier extends BaseNode {
  kind: 'ExportSpecifier';
  local: Identifier;
  exported: Identifier;
}

// ============================================================================
// Expressions
// ============================================================================

export type Expression =
  | Identifier
  | NumberLiteral
  | StringLiteral
  | BooleanLiteral
  | UndefinedLiteral
  | ArrayLiteral
  | ObjectLiteral
  | BinaryExpression
  | UnaryExpression
  | CallExpression
  | MemberExpression
  | IndexExpression
  | ArrowFunction
  | ConditionalExpression
  | AwaitExpression
  | DoExpression
  | MatchExpression
  | AssignmentExpression
  | BlockExpression
  | IfExpression;

export interface Identifier extends BaseNode {
  kind: 'Identifier';
  name: string;
}

export interface NumberLiteral extends BaseNode {
  kind: 'NumberLiteral';
  value: number;
  raw: string;
}

export interface StringLiteral extends BaseNode {
  kind: 'StringLiteral';
  value: string;
}

export interface BooleanLiteral extends BaseNode {
  kind: 'BooleanLiteral';
  value: boolean;
}

export interface UndefinedLiteral extends BaseNode {
  kind: 'UndefinedLiteral';
}

export interface ArrayLiteral extends BaseNode {
  kind: 'ArrayLiteral';
  elements: (Expression | SpreadElement)[];
}

export interface SpreadElement extends BaseNode {
  kind: 'SpreadElement';
  argument: Expression;
}

export interface ObjectLiteral extends BaseNode {
  kind: 'ObjectLiteral';
  properties: ObjectProperty[];
}

export interface ObjectProperty extends BaseNode {
  kind: 'ObjectProperty';
  key: Identifier | StringLiteral;
  value: Expression;
  shorthand: boolean;
}

export type BinaryOperator =
  | '+' | '-' | '*' | '/' | '%' | '**'
  | '===' | '!=='
  | '<' | '>' | '<=' | '>='
  | '&&' | '||';

export interface BinaryExpression extends BaseNode {
  kind: 'BinaryExpression';
  operator: BinaryOperator;
  left: Expression;
  right: Expression;
}

export type UnaryOperator = '!' | '-' | '+';

export interface UnaryExpression extends BaseNode {
  kind: 'UnaryExpression';
  operator: UnaryOperator;
  argument: Expression;
  prefix: boolean;
}

export interface CallExpression extends BaseNode {
  kind: 'CallExpression';
  callee: Expression;
  typeArguments?: TypeAnnotation[];
  arguments: Expression[];
}

export interface MemberExpression extends BaseNode {
  kind: 'MemberExpression';
  object: Expression;
  property: Identifier;
}

export interface IndexExpression extends BaseNode {
  kind: 'IndexExpression';
  object: Expression;
  index: Expression;
}

export interface ArrowFunction extends BaseNode {
  kind: 'ArrowFunction';
  typeParameters?: TypeParameter[];
  parameters: Parameter[];
  returnType?: TypeAnnotation;
  body: Expression | BlockStatement;
}

export interface ConditionalExpression extends BaseNode {
  kind: 'ConditionalExpression';
  condition: Expression;
  consequent: Expression;
  alternate: Expression;
}

export interface AwaitExpression extends BaseNode {
  kind: 'AwaitExpression';
  argument: Expression;
}

export interface DoExpression extends BaseNode {
  kind: 'DoExpression';
  bindings: DoBinding[];
  body: Expression;
}

export interface DoBinding extends BaseNode {
  kind: 'DoBinding';
  name: Identifier;
  value: Expression;
}

export interface MatchExpression extends BaseNode {
  kind: 'MatchExpression';
  discriminant: Expression;
  cases: MatchCase[];
}

export interface MatchCase extends BaseNode {
  kind: 'MatchCase';
  pattern: Pattern;
  body: Expression;
}

export type AssignmentOperator = '=' | '+=' | '-=' | '*=' | '/=';

export interface AssignmentExpression extends BaseNode {
  kind: 'AssignmentExpression';
  operator: AssignmentOperator;
  left: Identifier | MemberExpression | IndexExpression;
  right: Expression;
}

export interface BlockExpression extends BaseNode {
  kind: 'BlockExpression';
  statements: Statement[];
}

export interface IfExpression extends BaseNode {
  kind: 'IfExpression';
  condition: Expression;
  consequent: BlockStatement;
  alternate: BlockStatement | IfExpression;
}

// ============================================================================
// Patterns (for pattern matching)
// ============================================================================

export type Pattern =
  | Identifier
  | LiteralPattern
  | ObjectPattern
  | ArrayPattern
  | WildcardPattern;

export interface LiteralPattern extends BaseNode {
  kind: 'LiteralPattern';
  value: NumberLiteral | StringLiteral | BooleanLiteral | UndefinedLiteral;
}

export interface ObjectPattern extends BaseNode {
  kind: 'ObjectPattern';
  properties: ObjectPatternProperty[];
}

export interface ObjectPatternProperty extends BaseNode {
  kind: 'ObjectPatternProperty';
  key: Identifier;
  value?: Pattern;
}

export interface ArrayPattern extends BaseNode {
  kind: 'ArrayPattern';
  elements: (Pattern | undefined)[];
  rest?: Identifier;
}

export interface WildcardPattern extends BaseNode {
  kind: 'WildcardPattern';
}

// ============================================================================
// Types
// ============================================================================

export type TypeAnnotation =
  | TypeReference
  | FunctionType
  | ObjectType
  | ArrayType
  | TupleType
  | UnionType
  | LiteralType
  | EffectType;

export interface TypeReference extends BaseNode {
  kind: 'TypeReference';
  name: Identifier | QualifiedName;
  typeArguments?: TypeAnnotation[];
}

export interface QualifiedName extends BaseNode {
  kind: 'QualifiedName';
  left: Identifier | QualifiedName;
  right: Identifier;
}

export interface FunctionType extends BaseNode {
  kind: 'FunctionType';
  typeParameters?: TypeParameter[];
  parameters: ParameterType[];
  returnType: TypeAnnotation;
}

export interface ParameterType extends BaseNode {
  kind: 'ParameterType';
  name?: Identifier;
  type: TypeAnnotation;
  optional: boolean;
}

export interface ObjectType extends BaseNode {
  kind: 'ObjectType';
  properties: PropertySignature[];
}

export interface PropertySignature extends BaseNode {
  kind: 'PropertySignature';
  name: Identifier | StringLiteral;
  type: TypeAnnotation;
  optional: boolean;
  readonly: boolean;
}

export interface ArrayType extends BaseNode {
  kind: 'ArrayType';
  elementType: TypeAnnotation;
}

export interface TupleType extends BaseNode {
  kind: 'TupleType';
  elements: TypeAnnotation[];
}

export interface UnionType extends BaseNode {
  kind: 'UnionType';
  types: TypeAnnotation[];
}

export interface LiteralType extends BaseNode {
  kind: 'LiteralType';
  value: NumberLiteral | StringLiteral | BooleanLiteral;
}

export interface EffectType extends BaseNode {
  kind: 'EffectType';
  successType: TypeAnnotation;
  errorType?: TypeAnnotation;
  requirementType?: TypeAnnotation;
}

// ============================================================================
// Type Parameters
// ============================================================================

export interface TypeParameter extends BaseNode {
  kind: 'TypeParameter';
  name: Identifier;
  constraint?: TypeAnnotation;
  default?: TypeAnnotation;
}

// ============================================================================
// Function Parameters
// ============================================================================

export interface Parameter extends BaseNode {
  kind: 'Parameter';
  name: Identifier;
  type?: TypeAnnotation;
  defaultValue?: Expression;
  optional: boolean;
}

// ============================================================================
// Node Utilities
// ============================================================================

/**
 * Create an identifier node
 */
export function createIdentifier(name: string, span: Span): Identifier {
  return { kind: 'Identifier', name, span };
}

/**
 * Create a program node
 */
export function createProgram(statements: Statement[], span: Span): Program {
  return { kind: 'Program', statements, span };
}

/**
 * Check if a node is an expression
 */
export function isExpression(node: BaseNode): node is Expression {
  return [
    'Identifier',
    'NumberLiteral',
    'StringLiteral',
    'BooleanLiteral',
    'UndefinedLiteral',
    'ArrayLiteral',
    'ObjectLiteral',
    'BinaryExpression',
    'UnaryExpression',
    'CallExpression',
    'MemberExpression',
    'IndexExpression',
    'ArrowFunction',
    'ConditionalExpression',
    'AwaitExpression',
    'DoExpression',
    'MatchExpression',
    'AssignmentExpression',
    'BlockExpression',
    'IfExpression',
  ].includes(node.kind);
}

/**
 * Check if a node is a statement
 */
export function isStatement(node: BaseNode): node is Statement {
  return [
    'VariableDeclaration',
    'FunctionDeclaration',
    'TypeDeclaration',
    'ExpressionStatement',
    'ReturnStatement',
    'BreakStatement',
    'IfStatement',
    'WhileStatement',
    'ForStatement',
    'ImportDeclaration',
    'ExportDeclaration',
    'BlockStatement',
  ].includes(node.kind);
}
