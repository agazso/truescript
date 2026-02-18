import { describe, it, expect } from 'vitest';
import { Lexer, TokenType } from '../packages/compiler/src/lexer/index.js';

describe('Lexer', () => {
  it('should tokenize simple identifiers', () => {
    const lexer = new Lexer('foo bar baz');
    const tokens = lexer.tokenize();

    expect(tokens.length).toBe(4); // 3 identifiers + EOF
    expect(tokens[0]!.type).toBe(TokenType.Identifier);
    expect(tokens[0]!.value).toBe('foo');
    expect(tokens[1]!.type).toBe(TokenType.Identifier);
    expect(tokens[1]!.value).toBe('bar');
    expect(tokens[2]!.type).toBe(TokenType.Identifier);
    expect(tokens[2]!.value).toBe('baz');
    expect(tokens[3]!.type).toBe(TokenType.EOF);
  });

  it('should tokenize keywords', () => {
    const lexer = new Lexer('const let function return if else');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.type).toBe(TokenType.Const);
    expect(tokens[1]!.type).toBe(TokenType.Let);
    expect(tokens[2]!.type).toBe(TokenType.Function);
    expect(tokens[3]!.type).toBe(TokenType.Return);
    expect(tokens[4]!.type).toBe(TokenType.If);
    expect(tokens[5]!.type).toBe(TokenType.Else);
  });

  it('should tokenize numbers', () => {
    const lexer = new Lexer('42 3.14 1e10 2.5e-3');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.type).toBe(TokenType.Number);
    expect(tokens[0]!.value).toBe('42');
    expect(tokens[1]!.type).toBe(TokenType.Number);
    expect(tokens[1]!.value).toBe('3.14');
    expect(tokens[2]!.type).toBe(TokenType.Number);
    expect(tokens[2]!.value).toBe('1e10');
    expect(tokens[3]!.type).toBe(TokenType.Number);
    expect(tokens[3]!.value).toBe('2.5e-3');
  });

  it('should tokenize strings', () => {
    const lexer = new Lexer('"hello" \'world\'');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.type).toBe(TokenType.String);
    expect(tokens[0]!.value).toBe('hello');
    expect(tokens[1]!.type).toBe(TokenType.String);
    expect(tokens[1]!.value).toBe('world');
  });

  it('should tokenize operators', () => {
    const lexer = new Lexer('+ - * / % ** === !== < > <= >=');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.type).toBe(TokenType.Plus);
    expect(tokens[1]!.type).toBe(TokenType.Minus);
    expect(tokens[2]!.type).toBe(TokenType.Star);
    expect(tokens[3]!.type).toBe(TokenType.Slash);
    expect(tokens[4]!.type).toBe(TokenType.Percent);
    expect(tokens[5]!.type).toBe(TokenType.StarStar);
    expect(tokens[6]!.type).toBe(TokenType.StrictEqual);
    expect(tokens[7]!.type).toBe(TokenType.StrictNotEqual);
    expect(tokens[8]!.type).toBe(TokenType.LessThan);
    expect(tokens[9]!.type).toBe(TokenType.GreaterThan);
    expect(tokens[10]!.type).toBe(TokenType.LessEqual);
    expect(tokens[11]!.type).toBe(TokenType.GreaterEqual);
  });

  it('should reject loose equality ==', () => {
    const lexer = new Lexer('a == b');
    expect(() => lexer.tokenize()).toThrow(/Loose equality/);
  });

  it('should reject loose inequality !=', () => {
    const lexer = new Lexer('a != b');
    expect(() => lexer.tokenize()).toThrow(/Loose inequality/);
  });

  it('should tokenize await keyword', () => {
    const lexer = new Lexer('await foo');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.type).toBe(TokenType.Await);
    expect(tokens[0]!.value).toBe('await');
  });

  it('should skip comments', () => {
    const lexer = new Lexer('foo // comment\nbar /* block */ baz');
    const tokens = lexer.tokenize();

    expect(tokens.length).toBe(4); // foo, bar, baz, EOF
    expect(tokens[0]!.value).toBe('foo');
    expect(tokens[1]!.value).toBe('bar');
    expect(tokens[2]!.value).toBe('baz');
  });

  it('should handle escape sequences in strings', () => {
    const lexer = new Lexer('"hello\\nworld\\t!"');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.type).toBe(TokenType.String);
    expect(tokens[0]!.value).toBe('hello\nworld\t!');
  });

  it('should track source locations', () => {
    const lexer = new Lexer('foo\nbar');
    const tokens = lexer.tokenize();

    expect(tokens[0]!.span.start.line).toBe(1);
    expect(tokens[0]!.span.start.column).toBe(1);
    expect(tokens[1]!.span.start.line).toBe(2);
    expect(tokens[1]!.span.start.column).toBe(1);
  });
});
