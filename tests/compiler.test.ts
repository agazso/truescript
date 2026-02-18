import { describe, it, expect } from 'vitest';
import { compile } from '../packages/compiler/src/index.js';

describe('Compiler', () => {
  it('should compile a simple program', () => {
    const source = `
      function greet(name: String): String {
        return "Hello, " + name
      }
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.errors.length).toBe(0);
    expect(result.output).toContain('export const greet');
    expect(result.output).toContain('(name: string): string');
  });

  it('should compile functions with Effect return type', () => {
    const source = `
      function main(): Effect<undefined> {
        await Console.log("Hello")
        return undefined
      }
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('Effect.gen');
    expect(result.output).toContain("import { Console, Effect } from '@truescript/runtime'");
  });

  it('should compile type declarations', () => {
    const source = `
      type User = { id: Number, name: String }
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('export type User');
    expect(result.output).toContain('id: number');
    expect(result.output).toContain('name: string');
  });

  it('should compile union types', () => {
    const source = `
      type MaybeNumber = Number | undefined
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('number | undefined');
  });

  it('should report type errors', () => {
    const source = `
      const x: String = 42
    `;

    const result = compile(source);

    expect(result.success).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]!.message).toContain('not assignable');
  });

  it('should report effect errors', () => {
    const source = `
      function pureFunction(): undefined {
        await Console.log("error")
        return undefined
      }
    `;

    const result = compile(source);

    expect(result.success).toBe(false);
    expect(result.errors.some(e => e.message.includes('await') || e.message.includes('pure'))).toBe(true);
  });

  it('should compile arrow functions', () => {
    const source = `
      const add = (a: Number, b: Number): Number => a + b
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('const add = (a: number, b: number): number =>');
  });

  it('should compile array operations', () => {
    const source = `
      const numbers = [1, 2, 3]
      const doubled = numbers.map((n: Number): Number => n * 2)
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('[1, 2, 3]');
    expect(result.output).toContain('.map');
  });

  it('should compile conditional expressions', () => {
    const source = `
      const x = true ? 1 : 2
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('true ? 1 : 2');
  });

  it('should compile if statements', () => {
    const source = `
      function check(x: Number): String {
        if (x > 0) {
          return "positive"
        } else {
          return "not positive"
        }
      }
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('if (');
    expect(result.output).toContain('} else {');
  });

  it('should compile for..of loops', () => {
    const source = `
      function sum(numbers: Number[]): Number {
        let total = 0
        for (n of numbers) {
          total = total + n
        }
        return total
      }
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('for (const n of numbers)');
  });

  it('should compile Effect types correctly', () => {
    const source = `
      function fetch(): Effect<String, Error> {
        return await Effect.succeed("data")
      }
    `;

    const result = compile(source);

    expect(result.success).toBe(true);
    expect(result.output).toContain('Effect<string, Error>');
  });

  it('should skip type checking when requested', () => {
    const source = `
      const x: String = 42
    `;

    const result = compile(source, { skipTypeCheck: true });

    // Should succeed because type checking is skipped
    expect(result.success).toBe(true);
  });

  it('should skip effect checking when requested', () => {
    const source = `
      function pureFunction(): undefined {
        await Console.log("ok")
        return undefined
      }
    `;

    const result = compile(source, { skipEffectCheck: true, skipTypeCheck: true });

    // Should succeed because effect checking is skipped
    // (using await in a function without Effect return type is normally an error)
    expect(result.success).toBe(true);
  });

  // Expression-based semantics tests
  describe('Expression-based semantics', () => {
    it('should implicitly return last expression', () => {
      const source = `
        function double(x: Number): Number {
          x * 2
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return (x * 2)');
    });

    it('should return variable declaration value', () => {
      const source = `
        function test(): Number {
          const x = 5
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('const x = 5');
      expect(result.output).toContain('return x');
    });

    it('should compile if as expression', () => {
      const source = `
        function abs(x: Number): Number {
          if (x < 0) { -x } else { x }
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('if (');
      expect(result.output).toContain('return -x');
      expect(result.output).toContain('return x');
    });

    it('should compile block expressions to IIFEs', () => {
      const source = `
        const result: Number = {
          const a = 1
          const b = 2
          a + b
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('(() =>');
      expect(result.output).toContain('const a = 1');
      expect(result.output).toContain('const b = 2');
      expect(result.output).toContain('return (a + b)');
    });

    it('should compile nested if expressions', () => {
      const source = `
        function sign(x: Number): Number {
          if (x > 0) { 1 } else if (x < 0) { -1 } else { 0 }
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return 1');
      expect(result.output).toContain('return -1');
      expect(result.output).toContain('return 0');
    });

    it('should allow explicit return with implicit return', () => {
      const source = `
        function abs(x: Number): Number {
          if (x < 0) {
            return -x
          }
          x
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return -x');
      expect(result.output).toContain('return x');
    });

    it('should handle empty blocks with implicit return', () => {
      const source = `
        function nothing(): undefined {
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return undefined');
    });

    it('should type check if expressions correctly', () => {
      const source = `
        const x: Number = if (true) { 1 } else { 2 }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
    });

    it('should reject if expression without else', () => {
      const source = `
        const x: Number = if (true) { 1 }
      `;
      const result = compile(source);
      expect(result.success).toBe(false);
      expect(result.errors.some(e => e.message.includes('else'))).toBe(true);
    });

    it('should distinguish block expression from object literal', () => {
      const source = `
        const obj = { x: 1 }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('{ x: 1 }');
    });

    it('should handle effectful function implicit returns', () => {
      const source = `
        function main(): Effect<String> {
          "Hello"
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('Effect.gen');
      expect(result.output).toContain('return "Hello"');
    });
  });

  // Discarded Effect detection tests
  describe('Discarded Effect detection', () => {
    it('should error on discarded Effect expression', () => {
      const source = `
        function main(): Effect<undefined> {
          Console.log("ignored")
          return undefined
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(false);
      expect(result.errors.some(e => e.message.includes('Effect expression is discarded'))).toBe(true);
    });

    it('should allow awaited Effect', () => {
      const source = `
        function main(): Effect<undefined> {
          await Console.log("executed")
          return undefined
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
    });

    it('should allow explicitly discarded Effect with let _', () => {
      const source = `
        function main(): Effect<undefined> {
          let _ = Console.log("intentionally ignored")
          return undefined
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
    });

    it('should allow Effect as implicit return with await', () => {
      const source = `
        function main(): Effect<undefined> {
          await Console.log("executed")
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
    });

    it('should allow assigned Effect', () => {
      const source = `
        function main(): Effect<undefined> {
          const effect = Console.log("assigned")
          return await effect
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
    });

    it('should error on multiple discarded Effects', () => {
      const source = `
        function main(): Effect<undefined> {
          Console.log("first")
          Console.log("second")
          return undefined
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(false);
      expect(result.errors.filter(e => e.message.includes('Effect expression is discarded')).length).toBe(2);
    });
  });

  // Effect instance method tests
  describe('Effect instance methods', () => {
    it('should compile Effect.map with correct types', () => {
      const source = `
        function getName(): Effect<String> {
          return await Effect.succeed({ name: "Alice" }).map((obj: { name: String }): String => obj.name)
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('.map');
    });

    it('should compile Effect.flatMap with effect-returning function', () => {
      const source = `
        function greet(): Effect<String> {
          return await Effect.succeed("Alice").flatMap((name: String): Effect<String> =>
            Effect.succeed("Hello, " + name)
          )
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('.flatMap');
    });

    it('should compile Effect.catchAll with error handler', () => {
      const source = `
        type MyError = { _tag: "MyError", message: String }

        function createFailing(): Effect<String, MyError> {
          return await Effect.fail({ _tag: "MyError", message: "oops" })
        }

        function safe(): Effect<String> {
          return await createFailing().catchAll((err: MyError): Effect<String> =>
            Effect.succeed("recovered")
          )
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('.catchAll');
    });

    it('should compile Effect.tap with side-effect function', () => {
      const source = `
        function withLogging(): Effect<String> {
          return await Effect.succeed("value").tap((v: String): Effect<undefined> =>
            Console.log("Got: " + v)
          )
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('.tap');
    });

    it('should compile Effect.mapError to transform errors', () => {
      const source = `
        type ErrorA = { _tag: "ErrorA" }
        type ErrorB = { _tag: "ErrorB" }

        function createFailing(): Effect<String, ErrorA> {
          return await Effect.fail({ _tag: "ErrorA" })
        }

        function transform(): Effect<String, ErrorB> {
          return await createFailing().mapError((e: ErrorA): ErrorB => { return { _tag: "ErrorB" } })
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('.mapError');
    });

    it('should compile chained Effect methods', () => {
      const source = `
        function chained(): Effect<Number> {
          return await Effect.succeed(5)
            .map((n: Number): Number => n * 2)
            .map((n: Number): Number => n + 1)
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('.map');
    });
  });

  // Break expression tests
  describe('Break expressions', () => {
    it('should compile break with expression in function', () => {
      const source = `
        function test(x: Number): Number {
          if (x < 0) {
            break -x
          }
          x
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return -x');
    });

    it('should compile break without expression', () => {
      const source = `
        function test(): undefined {
          break
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return;');
    });

    it('should compile break in block expression', () => {
      const source = `
        const result: Number = {
          const x = 5
          if (x > 3) {
            break x * 2
          }
          x
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return (x * 2)');
    });

    it('should type check break expression', () => {
      const source = `
        function test(): Number {
          break 42
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
    });

    it('should use break for early return in functions', () => {
      const source = `
        function factorial(n: Number): Number {
          if (n <= 1) {
            break 1
          }
          n * factorial(n - 1)
        }
      `;
      const result = compile(source);
      expect(result.success).toBe(true);
      expect(result.output).toContain('return 1');
    });
  });
});
