import {
  Token,
  TokenType,
  Span,
  SourceLocation,
} from '../lexer/token.js';
import { Lexer } from '../lexer/lexer.js';
import * as AST from '../ast/nodes.js';

/**
 * Parser error
 */
export class ParseError extends Error {
  constructor(
    message: string,
    public readonly span: Span
  ) {
    super(`${message} at line ${span.start.line}, column ${span.start.column}`);
    this.name = 'ParseError';
  }
}

/**
 * Recursive descent parser for Truescript
 */
export class Parser {
  private tokens: Token[] = [];
  private position: number = 0;

  constructor(private source: string) {}

  /**
   * Parse the source code into an AST
   */
  parse(): AST.Program {
    const lexer = new Lexer(this.source);
    this.tokens = lexer.tokenize();
    this.position = 0;

    const statements: AST.Statement[] = [];
    const startLoc = this.currentToken().span.start;

    while (!this.isAtEnd()) {
      statements.push(this.parseStatement());
    }

    const endLoc = this.tokens[this.tokens.length - 1]!.span.end;

    return {
      kind: 'Program',
      statements,
      span: { start: startLoc, end: endLoc },
    };
  }

  // =========================================================================
  // Token Management
  // =========================================================================

  private currentToken(): Token {
    return this.tokens[this.position] ?? this.tokens[this.tokens.length - 1]!;
  }

  private peek(): Token {
    return this.currentToken();
  }

  private peekNext(): Token | undefined {
    return this.tokens[this.position + 1];
  }

  private isAtEnd(): boolean {
    return this.peek().type === TokenType.EOF;
  }

  private advance(): Token {
    if (!this.isAtEnd()) {
      this.position++;
    }
    return this.tokens[this.position - 1]!;
  }

  private check(type: TokenType): boolean {
    return this.peek().type === type;
  }

  private match(...types: TokenType[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private expect(type: TokenType, message: string): Token {
    if (this.check(type)) {
      return this.advance();
    }
    throw new ParseError(message, this.peek().span);
  }

  private createSpan(start: SourceLocation, end: SourceLocation): Span {
    return { start, end };
  }

  // =========================================================================
  // Statements
  // =========================================================================

  private parseStatement(): AST.Statement {
    if (this.check(TokenType.Const) || this.check(TokenType.Let)) {
      return this.parseVariableDeclaration();
    }

    if (this.check(TokenType.Function)) {
      return this.parseFunctionDeclaration();
    }

    if (this.check(TokenType.Type)) {
      return this.parseTypeDeclaration();
    }

    if (this.check(TokenType.If)) {
      return this.parseIfStatement();
    }

    if (this.check(TokenType.While)) {
      return this.parseWhileStatement();
    }

    if (this.check(TokenType.For)) {
      return this.parseForStatement();
    }

    if (this.check(TokenType.Return)) {
      return this.parseReturnStatement();
    }

    if (this.check(TokenType.Break)) {
      return this.parseBreakStatement();
    }

    if (this.check(TokenType.Import)) {
      return this.parseImportDeclaration();
    }

    if (this.check(TokenType.Export)) {
      return this.parseExportDeclaration();
    }

    if (this.check(TokenType.LeftBrace)) {
      return this.parseBlockStatement();
    }

    return this.parseExpressionStatement();
  }

  private parseVariableDeclaration(): AST.VariableDeclaration {
    const start = this.peek().span.start;
    const isConst = this.match(TokenType.Const);
    if (!isConst) {
      this.expect(TokenType.Let, "Expected 'const' or 'let'");
    }

    const name = this.parseIdentifier();
    let typeAnnotation: AST.TypeAnnotation | undefined;
    let initializer: AST.Expression | undefined;

    if (this.match(TokenType.Colon)) {
      typeAnnotation = this.parseTypeAnnotation();
    }

    if (this.match(TokenType.Assign)) {
      initializer = this.parseExpression();
    }

    const end = this.peek().span.end;

    return {
      kind: 'VariableDeclaration',
      isConst,
      name,
      typeAnnotation,
      initializer,
      span: this.createSpan(start, end),
    };
  }

  private parseFunctionDeclaration(): AST.FunctionDeclaration {
    const start = this.peek().span.start;
    this.expect(TokenType.Function, "Expected 'function'");

    const name = this.parseIdentifier();
    const typeParameters = this.parseOptionalTypeParameters();

    this.expect(TokenType.LeftParen, "Expected '('");
    const parameters = this.parseParameters();
    this.expect(TokenType.RightParen, "Expected ')'");

    let returnType: AST.TypeAnnotation | undefined;
    if (this.match(TokenType.Colon)) {
      returnType = this.parseTypeAnnotation();
    }

    const body = this.parseBlockStatement();

    return {
      kind: 'FunctionDeclaration',
      name,
      typeParameters,
      parameters,
      returnType,
      body,
      span: this.createSpan(start, body.span.end),
    };
  }

  private parseTypeDeclaration(): AST.TypeDeclaration {
    const start = this.peek().span.start;
    this.advance(); // consume 'type'

    const isDistinct = this.match(TokenType.Distinct);
    const name = this.parseIdentifier();
    const typeParameters = this.parseOptionalTypeParameters();

    this.expect(TokenType.Assign, "Expected '='");
    const type = this.parseTypeAnnotation();

    return {
      kind: 'TypeDeclaration',
      name,
      isDistinct,
      typeParameters,
      type,
      span: this.createSpan(start, type.span.end),
    };
  }

  private parseIfStatement(): AST.IfStatement {
    const start = this.peek().span.start;
    this.advance(); // consume 'if'

    this.expect(TokenType.LeftParen, "Expected '('");
    const condition = this.parseExpression();
    this.expect(TokenType.RightParen, "Expected ')'");

    const consequent = this.parseBlockStatement();

    let alternate: AST.BlockStatement | AST.IfStatement | undefined;
    if (this.match(TokenType.Else)) {
      if (this.check(TokenType.If)) {
        alternate = this.parseIfStatement();
      } else {
        alternate = this.parseBlockStatement();
      }
    }

    const end = (alternate ?? consequent).span.end;

    return {
      kind: 'IfStatement',
      condition,
      consequent,
      alternate,
      span: this.createSpan(start, end),
    };
  }

  private parseWhileStatement(): AST.WhileStatement {
    const start = this.peek().span.start;
    this.advance(); // consume 'while'

    this.expect(TokenType.LeftParen, "Expected '('");
    const condition = this.parseExpression();
    this.expect(TokenType.RightParen, "Expected ')'");

    const body = this.parseBlockStatement();

    return {
      kind: 'WhileStatement',
      condition,
      body,
      span: this.createSpan(start, body.span.end),
    };
  }

  private parseForStatement(): AST.ForStatement {
    const start = this.peek().span.start;
    this.advance(); // consume 'for'

    this.expect(TokenType.LeftParen, "Expected '('");
    const variable = this.parseIdentifier();
    this.expect(TokenType.Of, "Expected 'of'");
    const iterable = this.parseExpression();
    this.expect(TokenType.RightParen, "Expected ')'");

    const body = this.parseBlockStatement();

    return {
      kind: 'ForStatement',
      variable,
      iterable,
      body,
      span: this.createSpan(start, body.span.end),
    };
  }

  private parseReturnStatement(): AST.ReturnStatement {
    const start = this.peek().span.start;
    this.advance(); // consume 'return'

    let argument: AST.Expression | undefined;
    if (!this.check(TokenType.RightBrace) && !this.isAtEnd()) {
      argument = this.parseExpression();
    }

    const end = argument?.span.end ?? this.peek().span.end;

    return {
      kind: 'ReturnStatement',
      argument,
      span: this.createSpan(start, end),
    };
  }

  private parseBreakStatement(): AST.BreakStatement {
    const start = this.peek().span.start;
    this.advance(); // consume 'break'

    let argument: AST.Expression | undefined;
    if (!this.check(TokenType.RightBrace) && !this.isAtEnd()) {
      argument = this.parseExpression();
    }

    const end = argument?.span.end ?? this.peek().span.end;

    return {
      kind: 'BreakStatement',
      argument,
      span: this.createSpan(start, end),
    };
  }

  private parseBlockStatement(): AST.BlockStatement {
    const start = this.peek().span.start;
    this.expect(TokenType.LeftBrace, "Expected '{'");

    const statements: AST.Statement[] = [];
    while (!this.check(TokenType.RightBrace) && !this.isAtEnd()) {
      statements.push(this.parseStatement());
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'BlockStatement',
      statements,
      span: this.createSpan(start, end),
    };
  }

  private parseImportDeclaration(): AST.ImportDeclaration {
    const start = this.peek().span.start;
    this.advance(); // consume 'import'

    this.expect(TokenType.LeftBrace, "Expected '{'");
    const specifiers: AST.ImportSpecifier[] = [];

    do {
      const imported = this.parseIdentifier();
      let local = imported;

      if (this.match(TokenType.As)) {
        local = this.parseIdentifier();
      }

      specifiers.push({
        kind: 'ImportSpecifier',
        imported,
        local,
        span: this.createSpan(imported.span.start, local.span.end),
      });
    } while (this.match(TokenType.Comma));

    this.expect(TokenType.RightBrace, "Expected '}'");
    this.expect(TokenType.From, "Expected 'from'");

    const source = this.parseStringLiteral();

    return {
      kind: 'ImportDeclaration',
      specifiers,
      source,
      span: this.createSpan(start, source.span.end),
    };
  }

  private parseExportDeclaration(): AST.ExportDeclaration {
    const start = this.peek().span.start;
    this.advance(); // consume 'export'

    // export { ... } from "..."
    if (this.check(TokenType.LeftBrace)) {
      this.advance();
      const specifiers: AST.ExportSpecifier[] = [];

      do {
        const local = this.parseIdentifier();
        let exported = local;

        if (this.match(TokenType.As)) {
          exported = this.parseIdentifier();
        }

        specifiers.push({
          kind: 'ExportSpecifier',
          local,
          exported,
          span: this.createSpan(local.span.start, exported.span.end),
        });
      } while (this.match(TokenType.Comma));

      this.expect(TokenType.RightBrace, "Expected '}'");

      let source: AST.StringLiteral | undefined;
      if (this.match(TokenType.From)) {
        source = this.parseStringLiteral();
      }

      const end = source?.span.end ?? this.peek().span.end;

      return {
        kind: 'ExportDeclaration',
        specifiers,
        source,
        span: this.createSpan(start, end),
      };
    }

    // export const/let/fn/type
    let declaration: AST.Statement | undefined;

    if (this.check(TokenType.Const) || this.check(TokenType.Let)) {
      declaration = this.parseVariableDeclaration();
    } else if (this.check(TokenType.Function)) {
      declaration = this.parseFunctionDeclaration();
    } else if (this.check(TokenType.Type)) {
      declaration = this.parseTypeDeclaration();
    } else {
      throw new ParseError("Expected declaration after 'export'", this.peek().span);
    }

    return {
      kind: 'ExportDeclaration',
      declaration,
      span: this.createSpan(start, declaration.span.end),
    };
  }

  private parseExpressionStatement(): AST.ExpressionStatement {
    const expression = this.parseExpression();

    return {
      kind: 'ExpressionStatement',
      expression,
      span: expression.span,
    };
  }

  // =========================================================================
  // Expressions (Precedence Climbing)
  // =========================================================================

  private parseExpression(): AST.Expression {
    return this.parseAssignment();
  }

  private parseAssignment(): AST.Expression {
    const expr = this.parseConditional();

    if (
      this.check(TokenType.Assign) ||
      this.check(TokenType.PlusAssign) ||
      this.check(TokenType.MinusAssign) ||
      this.check(TokenType.StarAssign) ||
      this.check(TokenType.SlashAssign)
    ) {
      const operatorToken = this.advance();
      const operator = operatorToken.value as AST.AssignmentOperator;
      const right = this.parseAssignment();

      if (
        expr.kind !== 'Identifier' &&
        expr.kind !== 'MemberExpression' &&
        expr.kind !== 'IndexExpression'
      ) {
        throw new ParseError('Invalid assignment target', expr.span);
      }

      return {
        kind: 'AssignmentExpression',
        operator,
        left: expr as AST.Identifier | AST.MemberExpression | AST.IndexExpression,
        right,
        span: this.createSpan(expr.span.start, right.span.end),
      };
    }

    return expr;
  }

  private parseConditional(): AST.Expression {
    const condition = this.parseOr();

    if (this.match(TokenType.Question)) {
      const consequent = this.parseExpression();
      this.expect(TokenType.Colon, "Expected ':'");
      const alternate = this.parseConditional();

      return {
        kind: 'ConditionalExpression',
        condition,
        consequent,
        alternate,
        span: this.createSpan(condition.span.start, alternate.span.end),
      };
    }

    return condition;
  }

  private parseOr(): AST.Expression {
    let left = this.parseAnd();

    while (this.match(TokenType.Or)) {
      const right = this.parseAnd();
      left = {
        kind: 'BinaryExpression',
        operator: '||',
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseAnd(): AST.Expression {
    let left = this.parseEquality();

    while (this.match(TokenType.And)) {
      const right = this.parseEquality();
      left = {
        kind: 'BinaryExpression',
        operator: '&&',
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseEquality(): AST.Expression {
    let left = this.parseComparison();

    while (this.match(TokenType.StrictEqual, TokenType.StrictNotEqual)) {
      const operator = this.tokens[this.position - 1]!.value as '===' | '!==';
      const right = this.parseComparison();
      left = {
        kind: 'BinaryExpression',
        operator,
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseComparison(): AST.Expression {
    let left = this.parseAdditive();

    while (
      this.match(
        TokenType.LessThan,
        TokenType.GreaterThan,
        TokenType.LessEqual,
        TokenType.GreaterEqual
      )
    ) {
      const operator = this.tokens[this.position - 1]!.value as '<' | '>' | '<=' | '>=';
      const right = this.parseAdditive();
      left = {
        kind: 'BinaryExpression',
        operator,
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseAdditive(): AST.Expression {
    let left = this.parseMultiplicative();

    while (this.match(TokenType.Plus, TokenType.Minus)) {
      const operator = this.tokens[this.position - 1]!.value as '+' | '-';
      const right = this.parseMultiplicative();
      left = {
        kind: 'BinaryExpression',
        operator,
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseMultiplicative(): AST.Expression {
    let left = this.parseExponentiation();

    while (this.match(TokenType.Star, TokenType.Slash, TokenType.Percent)) {
      const operator = this.tokens[this.position - 1]!.value as '*' | '/' | '%';
      const right = this.parseExponentiation();
      left = {
        kind: 'BinaryExpression',
        operator,
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseExponentiation(): AST.Expression {
    const left = this.parseUnary();

    if (this.match(TokenType.StarStar)) {
      const right = this.parseExponentiation(); // Right associative
      return {
        kind: 'BinaryExpression',
        operator: '**',
        left,
        right,
        span: this.createSpan(left.span.start, right.span.end),
      };
    }

    return left;
  }

  private parseUnary(): AST.Expression {
    if (this.match(TokenType.Not, TokenType.Minus, TokenType.Plus)) {
      const operator = this.tokens[this.position - 1]!;
      const argument = this.parseUnary();
      return {
        kind: 'UnaryExpression',
        operator: operator.value as AST.UnaryOperator,
        argument,
        prefix: true,
        span: this.createSpan(operator.span.start, argument.span.end),
      };
    }

    return this.parsePostfix();
  }

  private parsePostfix(): AST.Expression {
    let expr = this.parsePrimary();

    while (true) {
      if (this.match(TokenType.Dot)) {
        const property = this.parsePropertyName();
        expr = {
          kind: 'MemberExpression',
          object: expr,
          property,
          span: this.createSpan(expr.span.start, property.span.end),
        };
      } else if (this.match(TokenType.LeftBracket)) {
        const index = this.parseExpression();
        const end = this.peek().span.end;
        this.expect(TokenType.RightBracket, "Expected ']'");
        expr = {
          kind: 'IndexExpression',
          object: expr,
          index,
          span: this.createSpan(expr.span.start, end),
        };
      } else if (this.check(TokenType.LeftParen)) {
        expr = this.parseCallExpression(expr);
      } else if (this.check(TokenType.LessThan)) {
        // Could be type arguments or comparison
        // Try to parse as type arguments
        const savedPosition = this.position;
        try {
          const typeArgs = this.parseTypeArguments();
          if (this.check(TokenType.LeftParen)) {
            expr = this.parseCallExpression(expr, typeArgs);
          } else {
            // Not a call, restore and break
            this.position = savedPosition;
            break;
          }
        } catch {
          this.position = savedPosition;
          break;
        }
      } else {
        break;
      }
    }

    return expr;
  }

  private parseCallExpression(
    callee: AST.Expression,
    typeArguments?: AST.TypeAnnotation[]
  ): AST.CallExpression {
    this.expect(TokenType.LeftParen, "Expected '('");

    const args: AST.Expression[] = [];
    if (!this.check(TokenType.RightParen)) {
      do {
        args.push(this.parseExpression());
      } while (this.match(TokenType.Comma));
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightParen, "Expected ')'");

    return {
      kind: 'CallExpression',
      callee,
      typeArguments,
      arguments: args,
      span: this.createSpan(callee.span.start, end),
    };
  }

  private parsePrimary(): AST.Expression {
    // await expression
    if (this.match(TokenType.Await)) {
      const start = this.tokens[this.position - 1]!.span.start;
      const argument = this.parseUnary();
      return {
        kind: 'AwaitExpression',
        argument,
        span: this.createSpan(start, argument.span.end),
      };
    }

    // do-notation
    if (this.check(TokenType.Do)) {
      return this.parseDoExpression();
    }

    // match expression
    if (this.check(TokenType.Match)) {
      return this.parseMatchExpression();
    }

    // if expression (requires else branch)
    if (this.check(TokenType.If)) {
      return this.parseIfExpression();
    }

    // Arrow function
    if (this.check(TokenType.LeftParen)) {
      // Could be grouped expression or arrow function
      const savedPosition = this.position;
      try {
        return this.parseArrowFunction();
      } catch {
        this.position = savedPosition;
        return this.parseGroupedExpression();
      }
    }

    // Identifier (could also start an arrow function)
    if (this.check(TokenType.Identifier)) {
      const id = this.parseIdentifier();
      if (this.match(TokenType.Arrow)) {
        // Single parameter arrow function
        const body = this.parseArrowBody();
        return {
          kind: 'ArrowFunction',
          parameters: [{
            kind: 'Parameter',
            name: id,
            optional: false,
            span: id.span,
          }],
          body,
          span: this.createSpan(id.span.start, body.span.end),
        };
      }
      return id;
    }

    // Literals
    if (this.check(TokenType.Number)) {
      return this.parseNumberLiteral();
    }

    if (this.check(TokenType.String)) {
      return this.parseStringLiteral();
    }

    if (this.check(TokenType.Boolean)) {
      return this.parseBooleanLiteral();
    }

    if (this.check(TokenType.Undefined)) {
      const token = this.advance();
      return {
        kind: 'UndefinedLiteral',
        span: token.span,
      };
    }

    // Array literal
    if (this.check(TokenType.LeftBracket)) {
      return this.parseArrayLiteral();
    }

    // Block expression or object literal
    if (this.check(TokenType.LeftBrace)) {
      return this.parseBlockOrObjectLiteral();
    }

    throw new ParseError('Expected expression', this.peek().span);
  }

  /**
   * Parse if as an expression (requires else branch)
   */
  private parseIfExpression(): AST.IfExpression {
    const start = this.peek().span.start;
    this.advance(); // consume 'if'

    this.expect(TokenType.LeftParen, "Expected '('");
    const condition = this.parseExpression();
    this.expect(TokenType.RightParen, "Expected ')'");

    const consequent = this.parseBlockStatement();

    this.expect(TokenType.Else, "If expression requires an else branch");

    let alternate: AST.BlockStatement | AST.IfExpression;
    if (this.check(TokenType.If)) {
      alternate = this.parseIfExpression();
    } else {
      alternate = this.parseBlockStatement();
    }

    const end = alternate.span.end;

    return {
      kind: 'IfExpression',
      condition,
      consequent,
      alternate,
      span: this.createSpan(start, end),
    };
  }

  /**
   * Distinguish between block expression and object literal
   */
  private parseBlockOrObjectLiteral(): AST.Expression {
    const savedPosition = this.position;
    const start = this.peek().span.start;
    this.advance(); // consume '{'

    // Empty braces - treat as empty object
    if (this.check(TokenType.RightBrace)) {
      const end = this.advance().span.end;
      return {
        kind: 'ObjectLiteral',
        properties: [],
        span: this.createSpan(start, end),
      };
    }

    // Check for "identifier :" pattern (object literal)
    // or "string :" pattern
    if (this.check(TokenType.Identifier) || this.check(TokenType.String)) {
      const keyToken = this.advance();
      if (this.check(TokenType.Colon)) {
        // It's an object literal
        this.position = savedPosition;
        return this.parseObjectLiteral();
      }
      // Check for shorthand property (identifier alone or with comma)
      if (keyToken.type === TokenType.Identifier &&
          (this.check(TokenType.Comma) || this.check(TokenType.RightBrace))) {
        this.position = savedPosition;
        return this.parseObjectLiteral();
      }
    }

    // Otherwise it's a block expression
    this.position = savedPosition;
    return this.parseBlockExpression();
  }

  /**
   * Parse a block expression
   */
  private parseBlockExpression(): AST.BlockExpression {
    const start = this.peek().span.start;
    this.expect(TokenType.LeftBrace, "Expected '{'");

    const statements: AST.Statement[] = [];
    while (!this.check(TokenType.RightBrace) && !this.isAtEnd()) {
      statements.push(this.parseStatement());
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'BlockExpression',
      statements,
      span: this.createSpan(start, end),
    };
  }

  private parseArrowFunction(): AST.ArrowFunction {
    const start = this.peek().span.start;

    this.expect(TokenType.LeftParen, "Expected '('");
    const parameters = this.parseParameters();
    this.expect(TokenType.RightParen, "Expected ')'");

    let returnType: AST.TypeAnnotation | undefined;
    if (this.match(TokenType.Colon)) {
      returnType = this.parseTypeAnnotation();
    }

    this.expect(TokenType.Arrow, "Expected '=>'");
    const body = this.parseArrowBody();

    return {
      kind: 'ArrowFunction',
      parameters,
      returnType,
      body,
      span: this.createSpan(start, body.span.end),
    };
  }

  private parseArrowBody(): AST.Expression | AST.BlockStatement {
    if (this.check(TokenType.LeftBrace)) {
      return this.parseBlockStatement();
    }
    return this.parseExpression();
  }

  private parseGroupedExpression(): AST.Expression {
    this.expect(TokenType.LeftParen, "Expected '('");
    const expr = this.parseExpression();
    this.expect(TokenType.RightParen, "Expected ')'");
    return expr;
  }

  private parseDoExpression(): AST.DoExpression {
    const start = this.peek().span.start;
    this.advance(); // consume 'do'
    this.expect(TokenType.LeftBrace, "Expected '{'");

    const bindings: AST.DoBinding[] = [];

    while (!this.check(TokenType.Return) && !this.check(TokenType.RightBrace)) {
      const name = this.parseIdentifier();
      this.expect(TokenType.LeftArrow, "Expected '<-'");
      const value = this.parseExpression();

      bindings.push({
        kind: 'DoBinding',
        name,
        value,
        span: this.createSpan(name.span.start, value.span.end),
      });
    }

    this.expect(TokenType.Return, "Expected 'return' in do expression");
    const body = this.parseExpression();
    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'DoExpression',
      bindings,
      body,
      span: this.createSpan(start, end),
    };
  }

  private parseMatchExpression(): AST.MatchExpression {
    const start = this.peek().span.start;
    this.advance(); // consume 'match'

    this.expect(TokenType.LeftParen, "Expected '('");
    const discriminant = this.parseExpression();
    this.expect(TokenType.RightParen, "Expected ')'");

    this.expect(TokenType.LeftBrace, "Expected '{'");

    const cases: AST.MatchCase[] = [];
    while (!this.check(TokenType.RightBrace)) {
      const pattern = this.parsePattern();
      this.expect(TokenType.Arrow, "Expected '=>'");
      const body = this.parseExpression();

      cases.push({
        kind: 'MatchCase',
        pattern,
        body,
        span: this.createSpan(pattern.span.start, body.span.end),
      });

      if (!this.check(TokenType.RightBrace)) {
        this.match(TokenType.Comma);
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'MatchExpression',
      discriminant,
      cases,
      span: this.createSpan(start, end),
    };
  }

  private parsePattern(): AST.Pattern {
    // Wildcard pattern (_)
    if (this.check(TokenType.Identifier) && this.peek().value === '_') {
      const token = this.advance();
      return {
        kind: 'WildcardPattern',
        span: token.span,
      };
    }

    // Object pattern
    if (this.check(TokenType.LeftBrace)) {
      return this.parseObjectPattern();
    }

    // Array pattern
    if (this.check(TokenType.LeftBracket)) {
      return this.parseArrayPattern();
    }

    // Literal patterns
    if (this.check(TokenType.Number)) {
      const literal = this.parseNumberLiteral();
      return {
        kind: 'LiteralPattern',
        value: literal,
        span: literal.span,
      };
    }

    if (this.check(TokenType.String)) {
      const literal = this.parseStringLiteral();
      return {
        kind: 'LiteralPattern',
        value: literal,
        span: literal.span,
      };
    }

    if (this.check(TokenType.Boolean)) {
      const literal = this.parseBooleanLiteral();
      return {
        kind: 'LiteralPattern',
        value: literal,
        span: literal.span,
      };
    }

    if (this.check(TokenType.Undefined)) {
      const token = this.advance();
      return {
        kind: 'LiteralPattern',
        value: { kind: 'UndefinedLiteral', span: token.span },
        span: token.span,
      };
    }

    // Identifier pattern (binding)
    return this.parseIdentifier();
  }

  private parseObjectPattern(): AST.ObjectPattern {
    const start = this.peek().span.start;
    this.advance(); // consume '{'

    const properties: AST.ObjectPatternProperty[] = [];

    while (!this.check(TokenType.RightBrace)) {
      const key = this.parseIdentifier();
      let value: AST.Pattern | undefined;

      if (this.match(TokenType.Colon)) {
        value = this.parsePattern();
      }

      properties.push({
        kind: 'ObjectPatternProperty',
        key,
        value,
        span: this.createSpan(key.span.start, (value ?? key).span.end),
      });

      if (!this.check(TokenType.RightBrace)) {
        this.expect(TokenType.Comma, "Expected ','");
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'ObjectPattern',
      properties,
      span: this.createSpan(start, end),
    };
  }

  private parseArrayPattern(): AST.ArrayPattern {
    const start = this.peek().span.start;
    this.advance(); // consume '['

    const elements: (AST.Pattern | undefined)[] = [];
    let rest: AST.Identifier | undefined;

    while (!this.check(TokenType.RightBracket)) {
      if (this.match(TokenType.Comma)) {
        elements.push(undefined);
        continue;
      }

      // Rest pattern (...name)
      if (this.check(TokenType.Dot) && this.peekNext()?.type === TokenType.Dot) {
        this.advance();
        this.advance();
        this.advance(); // consume three dots
        rest = this.parseIdentifier();
        break;
      }

      elements.push(this.parsePattern());

      if (!this.check(TokenType.RightBracket)) {
        this.match(TokenType.Comma);
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBracket, "Expected ']'");

    return {
      kind: 'ArrayPattern',
      elements,
      rest,
      span: this.createSpan(start, end),
    };
  }

  private parseArrayLiteral(): AST.ArrayLiteral {
    const start = this.peek().span.start;
    this.advance(); // consume '['

    const elements: (AST.Expression | AST.SpreadElement)[] = [];

    while (!this.check(TokenType.RightBracket)) {
      // TODO: Handle spread elements
      elements.push(this.parseExpression());

      if (!this.check(TokenType.RightBracket)) {
        this.expect(TokenType.Comma, "Expected ','");
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBracket, "Expected ']'");

    return {
      kind: 'ArrayLiteral',
      elements,
      span: this.createSpan(start, end),
    };
  }

  private parseObjectLiteral(): AST.ObjectLiteral {
    const start = this.peek().span.start;
    this.advance(); // consume '{'

    const properties: AST.ObjectProperty[] = [];

    while (!this.check(TokenType.RightBrace)) {
      const key = this.check(TokenType.String)
        ? this.parseStringLiteral()
        : this.parseIdentifier();

      let value: AST.Expression;
      let shorthand = false;

      if (this.match(TokenType.Colon)) {
        value = this.parseExpression();
      } else if (key.kind === 'Identifier') {
        // Shorthand property
        value = key;
        shorthand = true;
      } else {
        throw new ParseError('Expected ":"', this.peek().span);
      }

      properties.push({
        kind: 'ObjectProperty',
        key,
        value,
        shorthand,
        span: this.createSpan(key.span.start, value.span.end),
      });

      if (!this.check(TokenType.RightBrace)) {
        this.expect(TokenType.Comma, "Expected ','");
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'ObjectLiteral',
      properties,
      span: this.createSpan(start, end),
    };
  }

  // =========================================================================
  // Type Annotations
  // =========================================================================

  private parseTypeAnnotation(): AST.TypeAnnotation {
    return this.parseUnionType();
  }

  private parseUnionType(): AST.TypeAnnotation {
    let type = this.parsePrimaryType();

    if (this.check(TokenType.Pipe)) {
      const types: AST.TypeAnnotation[] = [type];
      while (this.match(TokenType.Pipe)) {
        types.push(this.parsePrimaryType());
      }
      type = {
        kind: 'UnionType',
        types,
        span: this.createSpan(types[0]!.span.start, types[types.length - 1]!.span.end),
      };
    }

    return type;
  }

  private parsePrimaryType(): AST.TypeAnnotation {
    // Function type
    if (this.check(TokenType.LeftParen)) {
      return this.parseFunctionType();
    }

    // Array type
    if (this.check(TokenType.LeftBracket)) {
      return this.parseTupleOrArrayType();
    }

    // Object type
    if (this.check(TokenType.LeftBrace)) {
      return this.parseObjectType();
    }

    // undefined keyword type
    if (this.check(TokenType.Undefined)) {
      const token = this.advance();
      return {
        kind: 'TypeReference',
        name: {
          kind: 'Identifier',
          name: 'undefined',
          span: token.span,
        },
        typeArguments: undefined,
        span: token.span,
      };
    }

    // String literal type
    if (this.check(TokenType.String)) {
      const literal = this.parseStringLiteral();
      return {
        kind: 'LiteralType',
        value: literal,
        span: literal.span,
      };
    }

    // Number literal type
    if (this.check(TokenType.Number)) {
      const literal = this.parseNumberLiteral();
      return {
        kind: 'LiteralType',
        value: literal,
        span: literal.span,
      };
    }

    // Boolean literal type
    if (this.check(TokenType.Boolean)) {
      const literal = this.parseBooleanLiteral();
      return {
        kind: 'LiteralType',
        value: literal,
        span: literal.span,
      };
    }

    // Type reference (including Effect<...>)
    return this.parseTypeReference();
  }

  private parseTypeReference(): AST.TypeAnnotation {
    const name = this.parseIdentifier();

    // Check for Effect type
    if (name.name === 'Effect') {
      return this.parseEffectType(name);
    }

    let typeArguments: AST.TypeAnnotation[] | undefined;
    if (this.check(TokenType.LessThan)) {
      typeArguments = this.parseTypeArguments();
    }

    // Check for array shorthand Type[]
    let result: AST.TypeAnnotation = {
      kind: 'TypeReference',
      name,
      typeArguments,
      span: this.createSpan(
        name.span.start,
        typeArguments ? this.tokens[this.position - 1]!.span.end : name.span.end
      ),
    };

    while (this.check(TokenType.LeftBracket) && this.peekNext()?.type === TokenType.RightBracket) {
      this.advance(); // [
      const end = this.advance().span.end; // ]
      result = {
        kind: 'ArrayType',
        elementType: result,
        span: this.createSpan(result.span.start, end),
      };
    }

    return result;
  }

  private parseEffectType(name: AST.Identifier): AST.EffectType {
    const start = name.span.start;

    // Type parameters are optional - Effect alone means Effect<undefined, never, never>
    if (!this.check(TokenType.LessThan)) {
      // Default successType to undefined when no type parameters provided
      const undefinedType: AST.TypeReference = {
        kind: 'TypeReference',
        name: {
          kind: 'Identifier',
          name: 'undefined',
          span: name.span,
        },
        typeArguments: undefined,
        span: name.span,
      };
      return {
        kind: 'EffectType',
        successType: undefinedType,
        errorType: undefined,
        requirementType: undefined,
        span: name.span,
      };
    }

    this.advance(); // consume '<'

    const successType = this.parseTypeAnnotation();

    let errorType: AST.TypeAnnotation | undefined;
    let requirementType: AST.TypeAnnotation | undefined;

    if (this.match(TokenType.Comma)) {
      errorType = this.parseTypeAnnotation();

      if (this.match(TokenType.Comma)) {
        requirementType = this.parseTypeAnnotation();
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.GreaterThan, "Expected '>'");

    return {
      kind: 'EffectType',
      successType,
      errorType,
      requirementType,
      span: this.createSpan(start, end),
    };
  }

  private parseFunctionType(): AST.FunctionType {
    const start = this.peek().span.start;

    this.expect(TokenType.LeftParen, "Expected '('");
    const parameters: AST.ParameterType[] = [];

    if (!this.check(TokenType.RightParen)) {
      do {
        let name: AST.Identifier | undefined;
        let optional = false;

        if (this.check(TokenType.Identifier) && this.peekNext()?.type === TokenType.Colon) {
          name = this.parseIdentifier();
          if (this.match(TokenType.Question)) {
            optional = true;
          }
          this.expect(TokenType.Colon, "Expected ':'");
        }

        const type = this.parseTypeAnnotation();

        parameters.push({
          kind: 'ParameterType',
          name,
          type,
          optional,
          span: this.createSpan(name?.span.start ?? type.span.start, type.span.end),
        });
      } while (this.match(TokenType.Comma));
    }

    this.expect(TokenType.RightParen, "Expected ')'");
    this.expect(TokenType.Arrow, "Expected '=>'");

    const returnType = this.parseTypeAnnotation();

    return {
      kind: 'FunctionType',
      parameters,
      returnType,
      span: this.createSpan(start, returnType.span.end),
    };
  }

  private parseTupleOrArrayType(): AST.TypeAnnotation {
    const start = this.peek().span.start;
    this.advance(); // consume '['

    // Empty tuple
    if (this.check(TokenType.RightBracket)) {
      const end = this.advance().span.end;
      return {
        kind: 'TupleType',
        elements: [],
        span: this.createSpan(start, end),
      };
    }

    const elements: AST.TypeAnnotation[] = [];
    do {
      elements.push(this.parseTypeAnnotation());
    } while (this.match(TokenType.Comma));

    const end = this.peek().span.end;
    this.expect(TokenType.RightBracket, "Expected ']'");

    return {
      kind: 'TupleType',
      elements,
      span: this.createSpan(start, end),
    };
  }

  private parseObjectType(): AST.ObjectType {
    const start = this.peek().span.start;
    this.advance(); // consume '{'

    const properties: AST.PropertySignature[] = [];

    while (!this.check(TokenType.RightBrace)) {
      const readonly = false; // TODO: add readonly support
      const name = this.check(TokenType.String)
        ? this.parseStringLiteral()
        : this.parseIdentifier();

      const optional = this.match(TokenType.Question);
      this.expect(TokenType.Colon, "Expected ':'");

      const type = this.parseTypeAnnotation();

      properties.push({
        kind: 'PropertySignature',
        name,
        type,
        optional,
        readonly,
        span: this.createSpan(name.span.start, type.span.end),
      });

      if (!this.check(TokenType.RightBrace)) {
        this.match(TokenType.Comma);
      }
    }

    const end = this.peek().span.end;
    this.expect(TokenType.RightBrace, "Expected '}'");

    return {
      kind: 'ObjectType',
      properties,
      span: this.createSpan(start, end),
    };
  }

  private parseTypeArguments(): AST.TypeAnnotation[] {
    this.expect(TokenType.LessThan, "Expected '<'");

    const args: AST.TypeAnnotation[] = [];
    do {
      args.push(this.parseTypeAnnotation());
    } while (this.match(TokenType.Comma));

    this.expect(TokenType.GreaterThan, "Expected '>'");

    return args;
  }

  private parseOptionalTypeParameters(): AST.TypeParameter[] | undefined {
    if (!this.check(TokenType.LessThan)) {
      return undefined;
    }

    this.advance(); // consume '<'

    const params: AST.TypeParameter[] = [];
    do {
      const name = this.parseIdentifier();
      let constraint: AST.TypeAnnotation | undefined;
      let defaultType: AST.TypeAnnotation | undefined;

      // TODO: Parse extends constraint

      if (this.match(TokenType.Assign)) {
        defaultType = this.parseTypeAnnotation();
      }

      params.push({
        kind: 'TypeParameter',
        name,
        constraint,
        default: defaultType,
        span: this.createSpan(name.span.start, (defaultType ?? name).span.end),
      });
    } while (this.match(TokenType.Comma));

    this.expect(TokenType.GreaterThan, "Expected '>'");

    return params;
  }

  // =========================================================================
  // Parameters
  // =========================================================================

  private parseParameters(): AST.Parameter[] {
    const params: AST.Parameter[] = [];

    if (!this.check(TokenType.RightParen)) {
      do {
        params.push(this.parseParameter());
      } while (this.match(TokenType.Comma));
    }

    return params;
  }

  private parseParameter(): AST.Parameter {
    const name = this.parseIdentifier();
    const optional = this.match(TokenType.Question);

    let type: AST.TypeAnnotation | undefined;
    if (this.match(TokenType.Colon)) {
      type = this.parseTypeAnnotation();
    }

    let defaultValue: AST.Expression | undefined;
    if (this.match(TokenType.Assign)) {
      defaultValue = this.parseExpression();
    }

    return {
      kind: 'Parameter',
      name,
      type,
      defaultValue,
      optional,
      span: this.createSpan(name.span.start, (defaultValue ?? type ?? name).span.end),
    };
  }

  // =========================================================================
  // Primitives
  // =========================================================================

  private parseIdentifier(): AST.Identifier {
    const token = this.expect(TokenType.Identifier, 'Expected identifier');
    return {
      kind: 'Identifier',
      name: token.value,
      span: token.span,
    };
  }

  private parseNumberLiteral(): AST.NumberLiteral {
    const token = this.expect(TokenType.Number, 'Expected number');
    return {
      kind: 'NumberLiteral',
      value: parseFloat(token.value),
      raw: token.value,
      span: token.span,
    };
  }

  private parseStringLiteral(): AST.StringLiteral {
    const token = this.expect(TokenType.String, 'Expected string');
    return {
      kind: 'StringLiteral',
      value: token.value,
      span: token.span,
    };
  }

  private parseBooleanLiteral(): AST.BooleanLiteral {
    const token = this.expect(TokenType.Boolean, 'Expected boolean');
    return {
      kind: 'BooleanLiteral',
      value: token.value === 'true',
      span: token.span,
    };
  }

  /**
   * Parse a property name - allows keywords to be used as property names
   * (like JavaScript: obj.from, obj.if, etc.)
   */
  private parsePropertyName(): AST.Identifier {
    const token = this.peek();

    // Allow identifiers
    if (token.type === TokenType.Identifier) {
      return this.parseIdentifier();
    }

    // Allow most keywords as property names (like JavaScript)
    const allowedKeywords = [
      TokenType.From, TokenType.As, TokenType.Type, TokenType.Function,
      TokenType.Const, TokenType.Let, TokenType.Return, TokenType.If,
      TokenType.Else, TokenType.While, TokenType.For, TokenType.In,
      TokenType.Of, TokenType.Import, TokenType.Export, TokenType.Await,
      TokenType.Do, TokenType.Match, TokenType.Distinct,
    ];

    if (allowedKeywords.includes(token.type)) {
      this.advance();
      return {
        kind: 'Identifier',
        name: token.value,
        span: token.span,
      };
    }

    throw new ParseError('Expected property name', token.span);
  }
}

/**
 * Convenience function to parse source code
 */
export function parse(source: string): AST.Program {
  const parser = new Parser(source);
  return parser.parse();
}
