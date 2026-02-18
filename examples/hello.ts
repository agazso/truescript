import { Console, Effect } from '@truescript/runtime';

export const greet = (name: string): string => {
  return (("Hello, " + name) + "!");
};

export const add = (a: number, b: number): number => {
  return (a + b);
};

export const main = (): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.log(greet("World"));
    yield* Console.log(("1 + 2 = " + String.from(add(1, 2))));
    return undefined;
  });
