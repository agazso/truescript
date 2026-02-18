import { Console, Effect } from '@truescript/runtime';

export type User = { id: number; name: string; email: string };

export const createUser = (id: number, name: string, email: string): User => {
  return { id: id, name: name, email: email };
};

export const formatUser = (user: User): string => {
  return (((((("User #" + String.from(user.id)) + ": ") + user.name) + " (") + user.email) + ")");
};

export const isValidEmail = (email: string): boolean => {
  return true;
};

export const validateUser = (user: User): boolean => {
  return ((user.id > 0) && isValidEmail(user.email));
};

export const main = (): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.log("User Management Demo");
    yield* Console.log("====================");
    const user1 = createUser(1, "Alice", "alice@example.com");
    const user2 = createUser(2, "Bob", "bob@example.com");
    const user3 = createUser(3, "Charlie", "charlie@example.com");
    yield* Console.log(formatUser(user1));
    yield* Console.log(formatUser(user2));
    yield* Console.log(formatUser(user3));
    yield* Console.log("");
    yield* Console.log("Validation Results:");
    if (validateUser(user1)) {
      yield* Console.log("  User 1 is valid");
    } else {
      yield* Console.log("  User 1 is invalid");
    }
    if (validateUser(user2)) {
      yield* Console.log("  User 2 is valid");
    } else {
      yield* Console.log("  User 2 is invalid");
    }
    yield* Console.log("");
    yield* Console.log("Done!");
    return undefined;
  });
