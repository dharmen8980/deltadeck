// Module-level state with listeners, the shape useSyncExternalStore (use-store.ts) reads.
// React-free, no `@/` imports: reached from tested modules.

export interface Emitter<A extends unknown[] = []> {
  emit(...args: A): void;
  /** returns the unsubscribe function */
  subscribe(listener: (...args: A) => void): () => void;
  /** whether anyone listens */
  readonly size: number;
}

/** A set of listeners called in subscription order. */
export function createEmitter<A extends unknown[] = []>(): Emitter<A> {
  const listeners = new Set<(...args: A) => void>();
  return {
    emit: (...args) => listeners.forEach((l) => l(...args)),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get size() {
      return listeners.size;
    },
  };
}

export interface Store<T> {
  get(): T;
  /** sets the value and tells the listeners (also when it is the same) */
  set(value: T): void;
  subscribe(listener: () => void): () => void;
}

/** One value and its listeners. */
export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const changed = createEmitter();
  return {
    get: () => value,
    set(next) {
      value = next;
      changed.emit();
    },
    subscribe: changed.subscribe,
  };
}
