/**
 * Effect<A?, E?, R?>
 *
 * A = Success type (defaults to undefined)
 * E = Error type (defaults to never)
 * R = Requirements/dependencies (defaults to never)
 *
 * Effects are lazy computations that describe side effects.
 * They don't run until explicitly executed.
 */

/**
 * Symbol to identify Effect instances
 */
const EffectSymbol = Symbol.for('truescript/Effect');

/**
 * Effect computation
 */
export class Effect<A = undefined, E = never, R = never> {
  readonly [EffectSymbol] = true;

  private constructor(
    private readonly _run: (context: EffectContext<R>) => Promise<Either<E, A>>
  ) {}

  /**
   * Create a successful effect
   */
  static succeed<A>(value: A): Effect<A, never, never> {
    return new Effect(async () => right(value));
  }

  /**
   * Create a failed effect
   */
  static fail<E>(error: E): Effect<never, E, never> {
    return new Effect(async () => left(error));
  }

  /**
   * Create an effect from a Promise
   */
  static fromPromise<A, E = unknown>(
    promise: () => Promise<A>,
    onError?: (e: unknown) => E
  ): Effect<A, E, never> {
    return new Effect(async () => {
      try {
        const value = await promise();
        return right(value);
      } catch (e) {
        return left((onError ? onError(e) : e) as E);
      }
    });
  }

  /**
   * Create an effect from a sync function
   */
  static sync<A>(fn: () => A): Effect<A, never, never> {
    return new Effect(async () => right(fn()));
  }

  /**
   * Create an effect from an async function
   */
  static async<A>(fn: () => Promise<A>): Effect<A, unknown, never> {
    return Effect.fromPromise(fn);
  }

  /**
   * Create an effect that requires a service
   */
  static service<R>(): Effect<R, never, R> {
    return new Effect(async (ctx) => {
      const service = ctx.get<R>();
      if (service === undefined) {
        throw new Error('Service not provided');
      }
      return right(service);
    });
  }

  /**
   * Generator-based effect composition
   */
  static gen<A, E, R>(
    fn: () => Generator<Effect<any, any, any>, A, any>
  ): Effect<A, E, R> {
    return new Effect(async (ctx) => {
      const gen = fn();
      let result = gen.next();

      while (!result.done) {
        const effect = result.value;
        const effectResult = await effect._run(ctx);

        if (isLeft(effectResult)) {
          return effectResult as Either<E, A>;
        }

        result = gen.next(effectResult.right);
      }

      return right(result.value);
    });
  }

  /**
   * Run multiple effects in parallel
   */
  static all<Effects extends readonly Effect<any, any, any>[]>(
    effects: [...Effects]
  ): Effect<
    { [K in keyof Effects]: Effects[K] extends Effect<infer A, any, any> ? A : never },
    Effects[number] extends Effect<any, infer E, any> ? E : never,
    Effects[number] extends Effect<any, any, infer R> ? R : never
  > {
    return new Effect(async (ctx) => {
      const results = await Promise.all(
        effects.map((e) => e._run(ctx))
      );

      const errors: any[] = [];
      const values: any[] = [];

      for (const result of results) {
        if (isLeft(result)) {
          errors.push(result.left);
        } else {
          values.push(result.right);
        }
      }

      if (errors.length > 0) {
        return left(errors[0]);
      }

      return right(values as any);
    });
  }

  /**
   * Run effects sequentially
   */
  static forEach<A, B, E, R>(
    items: readonly A[],
    fn: (a: A, index: number) => Effect<B, E, R>
  ): Effect<B[], E, R> {
    return new Effect(async (ctx) => {
      const results: B[] = [];

      for (let i = 0; i < items.length; i++) {
        const effect = fn(items[i]!, i);
        const result = await effect._run(ctx);

        if (isLeft(result)) {
          return result;
        }

        results.push(result.right);
      }

      return right(results);
    });
  }

  /**
   * Transform the success value (Functor map)
   */
  map<B>(fn: (a: A) => B): Effect<B, E, R> {
    return new Effect(async (ctx) => {
      const result = await this._run(ctx);
      if (isLeft(result)) {
        return result;
      }
      return right(fn(result.right));
    });
  }

  /**
   * Chain effects (Monad flatMap/bind)
   */
  flatMap<B, E2, R2>(
    fn: (a: A) => Effect<B, E2, R2>
  ): Effect<B, E | E2, R | R2> {
    return new Effect(async (ctx) => {
      const result = await this._run(ctx as any);
      if (isLeft(result)) {
        return result as Either<E | E2, B>;
      }
      const nextEffect = fn(result.right);
      return nextEffect._run(ctx as any);
    });
  }

  /**
   * Alias for flatMap
   */
  chain<B, E2, R2>(
    fn: (a: A) => Effect<B, E2, R2>
  ): Effect<B, E | E2, R | R2> {
    return this.flatMap(fn);
  }

  /**
   * Handle all errors
   */
  catchAll<B, E2, R2>(
    fn: (e: E) => Effect<B, E2, R2>
  ): Effect<A | B, E2, R | R2> {
    return new Effect(async (ctx) => {
      const result = await this._run(ctx as any);
      if (isLeft(result)) {
        const recovery = fn(result.left);
        return recovery._run(ctx as any);
      }
      return result as any;
    });
  }

  /**
   * Handle specific errors
   */
  catch<K extends E extends { _tag: string } ? E['_tag'] : never, B, E2, R2>(
    tag: K,
    fn: (e: Extract<E, { _tag: K }>) => Effect<B, E2, R2>
  ): Effect<A | B, Exclude<E, { _tag: K }> | E2, R | R2> {
    return new Effect(async (ctx) => {
      const result = await this._run(ctx as any);
      if (isLeft(result)) {
        const error = result.left as any;
        if (error?._tag === tag) {
          const recovery = fn(error);
          return recovery._run(ctx as any);
        }
      }
      return result as any;
    });
  }

  /**
   * Map errors
   */
  mapError<E2>(fn: (e: E) => E2): Effect<A, E2, R> {
    return new Effect(async (ctx) => {
      const result = await this._run(ctx);
      if (isLeft(result)) {
        return left(fn(result.left));
      }
      return result;
    });
  }

  /**
   * Provide a requirement
   */
  provide<R2 extends R>(service: R2): Effect<A, E, Exclude<R, R2>> {
    return new Effect(async (ctx) => {
      const newCtx = ctx.with(service);
      return this._run(newCtx as any);
    });
  }

  /**
   * Tap into the success value without changing it
   */
  tap<E2, R2>(
    fn: (a: A) => Effect<any, E2, R2>
  ): Effect<A, E | E2, R | R2> {
    return this.flatMap((a) => fn(a).map(() => a));
  }

  /**
   * Tap into the error without changing it
   */
  tapError<E2, R2>(
    fn: (e: E) => Effect<any, E2, R2>
  ): Effect<A, E | E2, R | R2> {
    return new Effect(async (ctx) => {
      const result = await this._run(ctx as any);
      if (isLeft(result)) {
        await fn(result.left)._run(ctx as any);
      }
      return result;
    });
  }

  /**
   * Execute the effect and return a Promise
   */
  async run(context?: EffectContext<R>): Promise<Either<E, A>> {
    return this._run(context ?? new EffectContext());
  }

  /**
   * Execute and throw on error
   */
  async runOrThrow(context?: EffectContext<R>): Promise<A> {
    const result = await this.run(context);
    if (isLeft(result)) {
      throw result.left;
    }
    return result.right;
  }

  /**
   * Make this effect iterable for yield*
   */
  [Symbol.iterator](): Generator<Effect<A, E, R>, A, A> {
    const self = this;
    return (function* () {
      return (yield self) as A;
    })();
  }
}

/**
 * Effect context for dependency injection
 */
export class EffectContext<R = never> {
  private services = new Map<any, any>();

  constructor(services?: Map<any, any>) {
    if (services) {
      this.services = new Map(services);
    }
  }

  get<T>(): T | undefined {
    // For simple cases, return the first service
    // In a full implementation, you'd use service tags
    const values = Array.from(this.services.values());
    return values[0] as T | undefined;
  }

  with<S>(service: S): EffectContext<R | S> {
    const newServices = new Map(this.services);
    newServices.set(service?.constructor ?? Symbol(), service);
    return new EffectContext(newServices);
  }
}

// ============================================================================
// Either type
// ============================================================================

export type Either<E, A> = Left<E> | Right<A>;

export interface Left<E> {
  readonly _tag: 'Left';
  readonly left: E;
}

export interface Right<A> {
  readonly _tag: 'Right';
  readonly right: A;
}

export function left<E>(e: E): Either<E, never> {
  return { _tag: 'Left', left: e };
}

export function right<A>(a: A): Either<never, A> {
  return { _tag: 'Right', right: a };
}

export function isLeft<E, A>(either: Either<E, A>): either is Left<E> {
  return either._tag === 'Left';
}

export function isRight<E, A>(either: Either<E, A>): either is Right<A> {
  return either._tag === 'Right';
}
