/**
 * Process-wide singletons live on `globalThis` under registered symbols, because Next.js
 * may load a module more than once in one process (architecture section 4).
 */
export function processSingleton<T>(name: string): {
  get(): T | undefined;
  set(value: T | undefined): void;
} {
  const key = Symbol.for(`rydeson.pos.${name}`);
  const store = globalThis as unknown as Record<symbol, T | undefined>;
  return {
    get: () => store[key],
    set: (value) => {
      store[key] = value;
    },
  };
}
