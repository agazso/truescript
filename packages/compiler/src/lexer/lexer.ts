import {
  Token,
  TokenType,
  SourceLocation,
  KEYWORDS,
  createToken,
} from './token.js';

/**
 * Lexer error
 */
export class LexerError extends Error {
  constructor(
    message: string,
    public readonly location: SourceLocation
  ) {
    super(`${message} at line ${location.line}, column ${location.column}`);
    this.name = 'LexerError';
  }
}

/**
 * Lexer for Truescript
 * Converts source code into a stream of tokens
 */
export class Lexer {
  private source: string;
  private position: number = 0;
  private line: number = 1;
  private column: number = 1;
  private tokens: Token[] = [];

  constructor(source: string) {
    this.source = source;
  }

  /**
   * Tokenize the entire source
   */
  tokenize(): Token[] {
    this.tokens = [];
    this.position = 0;
    this.line = 1;
    this.column = 1;

    while (!this.isAtEnd()) {
      this.scanToken();
    }

    this.tokens.push(createToken(
      TokenType.EOF,
      '',
      this.currentLocation(),
      this.currentLocation()
    ));

    return this.tokens;
  }

  /**
   * Get current source location
   */
  private currentLocation(): SourceLocation {
    return {
      line: this.line,
      column: this.column,
      offset: this.position,
    };
  }

  /**
   * Check if at end of source
   */
  private isAtEnd(): boolean {
    return this.position >= this.source.length;
  }

  /**
   * Get current character
   */
  private peek(): string {
    if (this.isAtEnd()) return '\0';
    return this.source[this.position]!;
  }

  /**
   * Get next character without consuming
   */
  private peekNext(): string {
    if (this.position + 1 >= this.source.length) return '\0';
    return this.source[this.position + 1]!;
  }

  /**
   * Look ahead n characters
   */
  private peekAhead(n: number): string {
    if (this.position + n >= this.source.length) return '\0';
    return this.source[this.position + n]!;
  }

  /**
   * Consume current character and advance
   */
  private advance(): string {
    const char = this.source[this.position]!;
    this.position++;
    if (char === '\n') {
      this.line++;
      this.column = 1;
    } else {
      this.column++;
    }
    return char;
  }

  /**
   * Match and consume a character if it matches
   */
  private match(expected: string): boolean {
    if (this.isAtEnd()) return false;
    if (this.peek() !== expected) return false;
    this.advance();
    return true;
  }

  /**
   * Add a token
   */
  private addToken(type: TokenType, value: string, start: SourceLocation): void {
    this.tokens.push(createToken(type, value, start, this.currentLocation()));
  }

  /**
   * Scan a single token
   */
  private scanToken(): void {
    this.skipWhitespace();
    if (this.isAtEnd()) return;

    const start = this.currentLocation();
    const char = this.advance();

    // Single character tokens
    switch (char) {
      case '(':
        this.addToken(TokenType.LeftParen, '(', start);
        return;
      case ')':
        this.addToken(TokenType.RightParen, ')', start);
        return;
      case '{':
        this.addToken(TokenType.LeftBrace, '{', start);
        return;
      case '}':
        this.addToken(TokenType.RightBrace, '}', start);
        return;
      case '[':
        this.addToken(TokenType.LeftBracket, '[', start);
        return;
      case ']':
        this.addToken(TokenType.RightBracket, ']', start);
        return;
      case ',':
        this.addToken(TokenType.Comma, ',', start);
        return;
      case ':':
        this.addToken(TokenType.Colon, ':', start);
        return;
      case ';':
        this.addToken(TokenType.Semicolon, ';', start);
        return;
      case '.':
        this.addToken(TokenType.Dot, '.', start);
        return;
      case '?':
        this.addToken(TokenType.Question, '?', start);
        return;
    }

    // Multi-character operators and tokens
    switch (char) {
      case '+':
        if (this.match('=')) {
          this.addToken(TokenType.PlusAssign, '+=', start);
        } else {
          this.addToken(TokenType.Plus, '+', start);
        }
        return;

      case '-':
        if (this.match('=')) {
          this.addToken(TokenType.MinusAssign, '-=', start);
        } else {
          this.addToken(TokenType.Minus, '-', start);
        }
        return;

      case '*':
        if (this.match('*')) {
          this.addToken(TokenType.StarStar, '**', start);
        } else if (this.match('=')) {
          this.addToken(TokenType.StarAssign, '*=', start);
        } else {
          this.addToken(TokenType.Star, '*', start);
        }
        return;

      case '/':
        if (this.match('/')) {
          // Single-line comment
          this.skipLineComment();
          return;
        } else if (this.match('*')) {
          // Multi-line comment
          this.skipBlockComment();
          return;
        } else if (this.match('=')) {
          this.addToken(TokenType.SlashAssign, '/=', start);
        } else {
          this.addToken(TokenType.Slash, '/', start);
        }
        return;

      case '%':
        this.addToken(TokenType.Percent, '%', start);
        return;

      case '=':
        if (this.match('=')) {
          if (this.match('=')) {
            this.addToken(TokenType.StrictEqual, '===', start);
          } else {
            // Truescript only allows ===, not ==
            throw new LexerError(
              "Loose equality '==' is not allowed in Truescript. Use '===' for strict equality",
              start
            );
          }
        } else if (this.match('>')) {
          this.addToken(TokenType.Arrow, '=>', start);
        } else {
          this.addToken(TokenType.Assign, '=', start);
        }
        return;

      case '!':
        if (this.match('=')) {
          if (this.match('=')) {
            this.addToken(TokenType.StrictNotEqual, '!==', start);
          } else {
            // Truescript only allows !==, not !=
            throw new LexerError(
              "Loose inequality '!=' is not allowed in Truescript. Use '!==' for strict inequality",
              start
            );
          }
        } else {
          this.addToken(TokenType.Not, '!', start);
        }
        return;

      case '<':
        if (this.match('=')) {
          this.addToken(TokenType.LessEqual, '<=', start);
        } else if (this.match('-')) {
          this.addToken(TokenType.LeftArrow, '<-', start);
        } else {
          this.addToken(TokenType.LessThan, '<', start);
        }
        return;

      case '>':
        if (this.match('=')) {
          this.addToken(TokenType.GreaterEqual, '>=', start);
        } else {
          this.addToken(TokenType.GreaterThan, '>', start);
        }
        return;

      case '&':
        if (this.match('&')) {
          this.addToken(TokenType.And, '&&', start);
        } else {
          throw new LexerError("Expected '&&' for logical AND", start);
        }
        return;

      case '|':
        if (this.match('|')) {
          this.addToken(TokenType.Or, '||', start);
        } else {
          this.addToken(TokenType.Pipe, '|', start);
        }
        return;

      case '"':
      case "'":
        this.scanString(char, start);
        return;
    }

    // Numbers
    if (this.isDigit(char)) {
      this.scanNumber(char, start);
      return;
    }

    // Identifiers and keywords
    if (this.isAlpha(char)) {
      this.scanIdentifier(char, start);
      return;
    }

    throw new LexerError(`Unexpected character '${char}'`, start);
  }

  /**
   * Skip whitespace (but not newlines for future use)
   */
  private skipWhitespace(): void {
    while (!this.isAtEnd()) {
      const char = this.peek();
      switch (char) {
        case ' ':
        case '\r':
        case '\t':
        case '\n':
          this.advance();
          break;
        default:
          return;
      }
    }
  }

  /**
   * Skip single-line comment
   */
  private skipLineComment(): void {
    while (!this.isAtEnd() && this.peek() !== '\n') {
      this.advance();
    }
  }

  /**
   * Skip block comment
   */
  private skipBlockComment(): void {
    let depth = 1;
    while (!this.isAtEnd() && depth > 0) {
      if (this.peek() === '/' && this.peekNext() === '*') {
        this.advance();
        this.advance();
        depth++;
      } else if (this.peek() === '*' && this.peekNext() === '/') {
        this.advance();
        this.advance();
        depth--;
      } else {
        this.advance();
      }
    }
  }

  /**
   * Scan a string literal
   */
  private scanString(quote: string, start: SourceLocation): void {
    let value = '';

    while (!this.isAtEnd() && this.peek() !== quote) {
      if (this.peek() === '\n') {
        throw new LexerError('Unterminated string literal', start);
      }

      if (this.peek() === '\\') {
        this.advance(); // consume backslash
        if (this.isAtEnd()) {
          throw new LexerError('Unterminated string literal', start);
        }
        const escaped = this.advance();
        switch (escaped) {
          case 'n':
            value += '\n';
            break;
          case 't':
            value += '\t';
            break;
          case 'r':
            value += '\r';
            break;
          case '\\':
            value += '\\';
            break;
          case '"':
            value += '"';
            break;
          case "'":
            value += "'";
            break;
          case '0':
            value += '\0';
            break;
          default:
            throw new LexerError(`Invalid escape sequence '\\${escaped}'`, this.currentLocation());
        }
      } else {
        value += this.advance();
      }
    }

    if (this.isAtEnd()) {
      throw new LexerError('Unterminated string literal', start);
    }

    this.advance(); // consume closing quote
    this.addToken(TokenType.String, value, start);
  }

  /**
   * Scan a number literal
   */
  private scanNumber(firstDigit: string, start: SourceLocation): void {
    let value = firstDigit;

    // Integer part
    while (this.isDigit(this.peek())) {
      value += this.advance();
    }

    // Decimal part
    if (this.peek() === '.' && this.isDigit(this.peekNext())) {
      value += this.advance(); // consume '.'
      while (this.isDigit(this.peek())) {
        value += this.advance();
      }
    }

    // Exponent part
    if (this.peek() === 'e' || this.peek() === 'E') {
      value += this.advance();
      if (this.peek() === '+' || this.peek() === '-') {
        value += this.advance();
      }
      if (!this.isDigit(this.peek())) {
        throw new LexerError('Invalid number literal: expected exponent', this.currentLocation());
      }
      while (this.isDigit(this.peek())) {
        value += this.advance();
      }
    }

    this.addToken(TokenType.Number, value, start);
  }

  /**
   * Scan an identifier or keyword
   */
  private scanIdentifier(firstChar: string, start: SourceLocation): void {
    let value = firstChar;

    while (this.isAlphaNumeric(this.peek())) {
      value += this.advance();
    }

    // Check if it's a keyword
    const keywordType = KEYWORDS[value];
    if (keywordType !== undefined) {
      this.addToken(keywordType, value, start);
    } else {
      this.addToken(TokenType.Identifier, value, start);
    }
  }

  /**
   * Check if character is a digit
   */
  private isDigit(char: string): boolean {
    return char >= '0' && char <= '9';
  }

  /**
   * Check if character is alphabetic or underscore
   */
  private isAlpha(char: string): boolean {
    return (char >= 'a' && char <= 'z') ||
           (char >= 'A' && char <= 'Z') ||
           char === '_';
  }

  /**
   * Check if character is alphanumeric or underscore
   */
  private isAlphaNumeric(char: string): boolean {
    return this.isAlpha(char) || this.isDigit(char);
  }
}

/**
 * Convenience function to tokenize source code
 */
export function tokenize(source: string): Token[] {
  const lexer = new Lexer(source);
  return lexer.tokenize();
}
