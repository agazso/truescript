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

export const getUserNameFormatted = (id: string): Effect<string> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).map((user: User): string => user.name).map((name: string): string => (("Name: " + name) + "!"));
  });

export const createGreetingEffect = (user: User): Effect<string> =>
  Effect.gen(function* () {
    yield* Console.log(("Creating greeting for " + user.name));
    return (("Hello, " + user.name) + "!");
  });

export const getUserGreeting = (id: string): Effect<string> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).flatMap(createGreetingEffect);
  });

export const handleNotFound = (err: NotFoundError): Effect<User> =>
  Effect.gen(function* () {
    yield* Console.log("User not found, using guest");
    return createUser("0", "Guest", "guest@example.com");
  });

export const safeGetUser = (id: string): Effect<User> =>
  Effect.gen(function* () {
    return yield* getUser(id).catchAll(handleNotFound);
  });

export type GenericError = { _tag: "GenericError"; reason: string };

export const toGenericError = (err: NotFoundError): GenericError => {
  return { _tag: "GenericError", reason: (("User " + err.id) + " not found") };
};

export const getUserWithGenericError = (id: string): Effect<User, GenericError> =>
  Effect.gen(function* () {
    return yield* getUser(id).mapError(toGenericError);
  });

export const logUser = (user: User): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.log(("Found user: " + user.name));
    return undefined;
  });

export const fetchUserWithLogging = (id: string): Effect<User> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).tap(logUser);
  });

export const logError = (err: NotFoundError): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.error((("Error: User " + err.id) + " not found"));
    return undefined;
  });

export const fetchWithErrorLogging = (id: string): Effect<User, NotFoundError> =>
  Effect.gen(function* () {
    return yield* getUser(id).tapError(logError);
  });

export const getUserGreetingWithChain = (id: string): Effect<string> =>
  Effect.gen(function* () {
    return yield* fetchUser(id).chain(createGreetingEffect);
  });

export const wrapValue = (value: string): Effect<string> =>
  Effect.gen(function* () {
    return yield* Effect.succeed(value);
  });

export const computeSync = (): Effect<string> =>
  Effect.gen(function* () {
    return yield* Effect.sync((): string => "Computed: forty-two");
  });

export type DatabaseService = { _tag: "DatabaseService"; connectionString: string };

export const queryDatabase = (query: string): Effect<string, NotFoundError, DatabaseService> =>
  Effect.gen(function* () {
    const db = yield* Effect.service<DatabaseService>();
    yield* Console.log(("Connection: " + db.connectionString));
    yield* Console.log(("Executing query: " + query));
    return ("Query result for: " + query);
  });

export const runQuery = (query: string): Effect<string, NotFoundError> =>
  Effect.gen(function* () {
    const db: DatabaseService = { _tag: "DatabaseService", connectionString: "localhost:5432" };
    return yield* queryDatabase(query).provide(db);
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
    yield* Console.log("5. Using chained .map() - Transform multiple times");
    const formattedName = yield* getUserNameFormatted("5");
    yield* Console.log(("   Result: " + formattedName));
    yield* Console.log("");
    yield* Console.log("6. Using .flatMap() - Chain to another effect");
    const flatMappedGreeting = yield* getUserGreeting("6");
    yield* Console.log(("   Result: " + flatMappedGreeting));
    yield* Console.log("");
    yield* Console.log("7. Using .catchAll() - Error recovery");
    const recoveredUser = yield* safeGetUser("");
    yield* Console.log(("   Result: " + formatUser(recoveredUser)));
    yield* Console.log("");
    yield* Console.log("8. Using .mapError() - Transform error type");
    const userWithMappedError = yield* getUserWithGenericError("8");
    yield* Console.log(("   Result: " + formatUser(userWithMappedError)));
    yield* Console.log("");
    yield* Console.log("9. Using .tap() - Side effects");
    const tappedUser = yield* fetchUserWithLogging("9");
    yield* Console.log(("   Result: " + formatUser(tappedUser)));
    yield* Console.log("");
    yield* Console.log("10. Using .tapError() - Log errors without changing them");
    const errorLoggedUser = yield* fetchWithErrorLogging("10");
    yield* Console.log(("   Result: " + formatUser(errorLoggedUser)));
    yield* Console.log("");
    yield* Console.log("11. Using .chain() - Alias for .flatMap()");
    const chainedGreeting = yield* getUserGreetingWithChain("11");
    yield* Console.log(("   Result: " + chainedGreeting));
    yield* Console.log("");
    yield* Console.log("12. Using Effect.succeed() - Wrap pure value");
    const wrappedValue = yield* wrapValue("Hello from Effect.succeed!");
    yield* Console.log(("   Result: " + wrappedValue));
    yield* Console.log("");
    yield* Console.log("13. Using Effect.sync() - Wrap synchronous computation");
    const syncResult = yield* computeSync();
    yield* Console.log(("   Result: " + syncResult));
    yield* Console.log("");
    yield* Console.log("14. Using Effect<A, E, R> - Requirements with .provide()");
    const queryResult = yield* runQuery("SELECT * FROM users");
    yield* Console.log(("   Result: " + queryResult));
    yield* Console.log("");
    yield* Console.log("Done!");
    return undefined;
  });
