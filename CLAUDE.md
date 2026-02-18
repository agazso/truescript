# Truescript

Experimental programming language that compiles to TypeScript. Emphasizes pure functions, effect isolation, and strict type safety.

## Build & Test Commands

```bash
pnpm install          # Install dependencies
pnpm build            # Build all packages
pnpm test run         # Run all tests
pnpm test -- --watch  # Run tests in watch mode
pnpm clean            # Remove build artifacts
```

### CLI Usage

```bash
truescript compile <files...>   # Compile .trs to .ts
truescript check <files...>     # Type check without emitting
truescript run <file>           # Compile and execute
```

## Project Structure

```
packages/
├── compiler/     # Core compiler (lexer, parser, type checker, codegen)
├── cli/          # Command-line interface
├── runtime/      # Effect system and services (Console, Http, File, etc.)
└── stdlib/       # Standard library (Option, Result, utilities)
examples/         # Example .trs programs
tests/            # Vitest test files
```

## Compiler Pipeline

```
Source (.trs) → Lexer → Parser → TypeChecker → EffectChecker → Emitter → TypeScript (.ts)
```

Key files in `packages/compiler/src/`:
- `lexer/lexer.ts` - Tokenization
- `parser/parser.ts` - Recursive descent parser
- `types/type-checker.ts` - Type inference and validation
- `effects/effect-checker.ts` - Pure/effectful function separation
- `codegen/emitter.ts` - TypeScript code generation

## Language Features

### Types
- Primitives: `Number`, `String`, `Boolean`, `undefined`
- Collections: `[T]` (arrays), `{ field: T }` (objects)
- Effects: `Effect<Success, Error?, Dependencies?>`
- Union types: `A | B`
- Type aliases: `type MyType = SomeType`
- Distinct types: `distinct type UserId = Number`

### Key Syntax

```truescript
// Pure function (returns a non-Effect type)
function add(a: Number, b: Number): Number {
  return a + b
}

// Effectful function (returns Effect<T> - can perform side effects)
function main(): Effect<undefined> {
  await Console.log("Hello")
  return undefined
}

// Type definition
type User = { id: Number, name: String }
```

### Language Rules
- **Strict equality only**: Use `===` and `!==` (loose `==` is rejected)
- **No null**: Only `undefined` exists; use `Option` or `Result` types
- **Type-driven effects**: Functions returning `Effect<T>` can use `await` and perform side effects; functions with other return types are pure
- **Explicit effects**: Side effects must be wrapped in `Effect` and executed explicitly

## Code Conventions

- **Naming**: PascalCase for types/classes, camelCase for functions, UPPER_SNAKE_CASE for constants
- **Private members**: Prefix with `_`
- **TypeScript**: Strict mode, ES2022 target, NodeNext modules
- **Formatting**: 2-space indentation, semicolons required, single quotes

## Dependencies

- Node.js >= 18.0.0
- pnpm (workspace monorepo)
- TypeScript 5.3.3+
- Vitest for testing
