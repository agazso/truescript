import { Console, Effect } from '@truescript/runtime';

export type Operation = string;

export type CalcResult = { success: boolean; value: number; error: string };

export const add = (a: number, b: number): number => {
  return (a + b);
};

export const subtract = (a: number, b: number): number => {
  return (a - b);
};

export const multiply = (a: number, b: number): number => {
  return (a * b);
};

export const divide = (a: number, b: number): CalcResult => {
  if ((b === 0)) {
    return { success: false, value: 0, error: "Division by zero" };
  }
  return { success: true, value: (a / b), error: "" };
};

export const calculate = (op: Operation, a: number, b: number): CalcResult => {
  if ((op === "add")) {
    return { success: true, value: add(a, b), error: "" };
  }
  if ((op === "subtract")) {
    return { success: true, value: subtract(a, b), error: "" };
  }
  if ((op === "multiply")) {
    return { success: true, value: multiply(a, b), error: "" };
  }
  if ((op === "divide")) {
    return divide(a, b);
  }
  return { success: false, value: 0, error: "Unknown operation" };
};

export const formatResult = (result: CalcResult): string => {
  if (result.success) {
    return ("Result: " + String.from(result.value));
  }
  return ("Error: " + result.error);
};

export const main = (): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.log("Calculator Demo");
    yield* Console.log("================");
    const r1 = calculate("add", 10, 5);
    yield* Console.log(("10 + 5 = " + formatResult(r1)));
    const r2 = calculate("subtract", 10, 5);
    yield* Console.log(("10 - 5 = " + formatResult(r2)));
    const r3 = calculate("multiply", 10, 5);
    yield* Console.log(("10 * 5 = " + formatResult(r3)));
    const r4 = calculate("divide", 10, 5);
    yield* Console.log(("10 / 5 = " + formatResult(r4)));
    const r5 = calculate("divide", 10, 0);
    yield* Console.log(("10 / 0 = " + formatResult(r5)));
    return undefined;
  });
