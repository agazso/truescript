import { Console, Effect } from '@truescript/runtime';

export type ValidationError = { _tag: "ValidationError"; field: string; message: string };

export type NotFoundError = { _tag: "NotFoundError"; id: string };

export type AppError = ValidationError | NotFoundError;

export type User = { id: string; name: string; email: string };

export const createUser = (id: string, name: string, email: string): User => {
  return { id: id, name: name, email: email };
};

export const formatUser = (user: User): string => {
  return (((((("User " + user.id) + ": ") + user.name) + " (") + user.email) + ")");
};

export const fetchUser = (id: string): Effect<User> =>
  Effect.gen(function* () {
    yield* Console.log((("Fetching user " + id) + "..."));
    return createUser(id, "Alice", "alice@example.com");
  });

export const getUser = (id: string): Effect<User, NotFoundError> =>
  Effect.gen(function* () {
    if ((id === "")) {
      return yield* Effect.fail({ _tag: "NotFoundError", id: id });
    }
    return createUser(id, "Alice", "alice@example.com");
  });

export const validateUser = (user: User): Effect<User> =>
  Effect.gen(function* () {
    yield* Console.log((("Validating user " + user.name) + "..."));
    if ((user.name === "")) {
      yield* Console.error("Validation failed: empty name");
    }
    return user;
  });

export const fetchAndValidateUser = (id: string): Effect<User> =>
  Effect.gen(function* () {
    const user = yield* fetchUser(id);
    const validated = yield* validateUser(user);
    return validated;
  });

export const greetUser = (id: string, appName: string): Effect<string> =>
  Effect.gen(function* () {
    const user = yield* fetchUser(id);
    return (((appName + " welcomes ") + user.name) + "!");
  });

export const getUserName = (id: string): Effect<string> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).map((user: User): string => user.name);
  });

export const getUserGreeting = (id: string): Effect<string> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).flatMap((user: User): Effect<string> => Effect.gen(function* () { return Effect.succeed((("Hello, " + user.name) + "!")); }));
  });

export const safeGetUser = (id: string): Effect<User> =>
  Effect.gen(function* () {
    return yield* getUser(id).catchAll((err: NotFoundError): Effect<User> => Effect.gen(function* () { return Effect.succeed(createUser("0", "Guest", "guest@example.com")); }));
  });

export const fetchUserWithLogging = (id: string): Effect<User> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).tap((user: User): Effect<undefined> => Effect.gen(function* () { return Console.log(("Found user: " + user.name)); }));
  });

export const main = (): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.log("=== Effect<Success, Error> Demo ===");
    yield* Console.log("");
    yield* Console.log("1. Effect<User> - Fetch a user");
    const user1 = yield* fetchUser("1");
    yield* Console.log(("   Result: " + formatUser(user1)));
    yield* Console.log("");
    yield* Console.log("2. Composing effects - Fetch and validate");
    const user2 = yield* fetchAndValidateUser("2");
    yield* Console.log(("   Result: " + formatUser(user2)));
    yield* Console.log("");
    yield* Console.log("3. Effect<String> - Greeting with user data");
    const greeting = yield* greetUser("3", "MyApp");
    yield* Console.log(("   Result: " + greeting));
    yield* Console.log("");
    yield* Console.log("4. Using .map() - Get user name only");
    const name = yield* getUserName("4");
    yield* Console.log(("   Result: " + name));
    yield* Console.log("");
    yield* Console.log("5. Using .flatMap() - Chain effects");
    const chainedGreeting = yield* getUserGreeting("5");
    yield* Console.log(("   Result: " + chainedGreeting));
    yield* Console.log("");
    yield* Console.log("6. Using .catchAll() - Error recovery");
    const recoveredUser = yield* safeGetUser("");
    yield* Console.log(("   Result: " + formatUser(recoveredUser)));
    yield* Console.log("");
    yield* Console.log("7. Using .tap() - Side effects");
    const tappedUser = yield* fetchUserWithLogging("7");
    yield* Console.log(("   Result: " + formatUser(tappedUser)));
    yield* Console.log("");
    yield* Console.log("Done!");
    return undefined;
  });
