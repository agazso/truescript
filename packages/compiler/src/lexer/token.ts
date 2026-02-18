/**
 * Token types for Truescript
 */
export enum TokenType {
  // Literals
  Number = 'Number',
  String = 'String',
  Boolean = 'Boolean',
  Undefined = 'Undefined',

  // Identifiers and Keywords
  Identifier = 'Identifier',

  // Keywords
  Const = 'Const',
  Let = 'Let',
  Function = 'Function',
  Return = 'Return',
  If = 'If',
  Else = 'Else',
  While = 'While',
  For = 'For',
  In = 'In',
  Of = 'Of',
  Type = 'Type',
  Import = 'Import',
  Export = 'Export',
  From = 'From',
  As = 'As',
  Await = 'Await',
  Do = 'Do',
  Match = 'Match',
  Distinct = 'Distinct',
  Break = 'Break',

  // Operators
  Plus = 'Plus',                   // +
  Minus = 'Minus',                 // -
  Star = 'Star',                   // *
  Slash = 'Slash',                 // /
  Percent = 'Percent',             // %
  StarStar = 'StarStar',           // **

  // Comparison (strict equality only)
  StrictEqual = 'StrictEqual',     // ===
  StrictNotEqual = 'StrictNotEqual', // !==
  LessThan = 'LessThan',           // <
  GreaterThan = 'GreaterThan',     // >
  LessEqual = 'LessEqual',         // <=
  GreaterEqual = 'GreaterEqual',   // >=

  // Logical
  And = 'And',                     // &&
  Or = 'Or',                       // ||
  Not = 'Not',                     // !

  // Assignment
  Assign = 'Assign',               // =
  PlusAssign = 'PlusAssign',       // +=
  MinusAssign = 'MinusAssign',     // -=
  StarAssign = 'StarAssign',       // *=
  SlashAssign = 'SlashAssign',     // /=

  // Delimiters
  LeftParen = 'LeftParen',         // (
  RightParen = 'RightParen',       // )
  LeftBrace = 'LeftBrace',         // {
  RightBrace = 'RightBrace',       // }
  LeftBracket = 'LeftBracket',     // [
  RightBracket = 'RightBracket',   // ]

  // Punctuation
  Comma = 'Comma',                 // ,
  Colon = 'Colon',                 // :
  Semicolon = 'Semicolon',         // ;
  Dot = 'Dot',                     // .
  Arrow = 'Arrow',                 // =>
  LeftArrow = 'LeftArrow',         // <-
  Pipe = 'Pipe',                   // |
  Question = 'Question',           // ?

  // Special
  EOF = 'EOF',
  Newline = 'Newline',

  // Error
  Error = 'Error',
}

/**
 * Reserved keywords mapping
 */
export const KEYWORDS: Record<string, TokenType> = {
  'const': TokenType.Const,
  'let': TokenType.Let,
  'function': TokenType.Function,
  'return': TokenType.Return,
  'if': TokenType.If,
  'else': TokenType.Else,
  'while': TokenType.While,
  'for': TokenType.For,
  'in': TokenType.In,
  'of': TokenType.Of,
  'type': TokenType.Type,
  'import': TokenType.Import,
  'export': TokenType.Export,
  'from': TokenType.From,
  'as': TokenType.As,
  'await': TokenType.Await,
  'do': TokenType.Do,
  'match': TokenType.Match,
  'distinct': TokenType.Distinct,
  'break': TokenType.Break,
  'true': TokenType.Boolean,
  'false': TokenType.Boolean,
  'undefined': TokenType.Undefined,
};

/**
 * Source location for error reporting
 */
export interface SourceLocation {
  line: number;
  column: number;
  offset: number;
}

/**
 * Token span in source code
 */
export interface Span {
  start: SourceLocation;
  end: SourceLocation;
}

/**
 * A token produced by the lexer
 */
export interface Token {
  type: TokenType;
  value: string;
  span: Span;
}

/**
 * Create a token
 */
export function createToken(
  type: TokenType,
  value: string,
  start: SourceLocation,
  end: SourceLocation
): Token {
  return {
    type,
    value,
    span: { start, end },
  };
}

/**
 * Check if a token is a specific type
 */
export function isToken(token: Token, type: TokenType): boolean {
  return token.type === type;
}

/**
 * Check if a token is one of several types
 */
export function isOneOf(token: Token, types: TokenType[]): boolean {
  return types.includes(token.type);
}
