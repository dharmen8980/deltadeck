// A small least-recently-used cache for rendered output (highlighted code, mermaid SVG), so a
// file opened again, or shown again by Back, does not redo the work. No `@/` imports: unit
// tested with node --test.

export class LruCache<K, V> {
  private readonly map = new Map<K, { v: V; w: number }>();
  private readonly maxEntries: number;
  private readonly maxWeight: number;
  private readonly weigh: (v: V) => number;
  private total = 0;

  /** At most `maxEntries` values, together weighing at most `maxWeight` (`weigh`: 1 each by default). */
  constructor(maxEntries: number, maxWeight = Infinity, weigh: (v: V) => number = () => 1) {
    this.maxEntries = maxEntries;
    this.maxWeight = maxWeight;
    this.weigh = weigh;
  }

  get size(): number {
    return this.map.size;
  }

  /** The value, now the most recently used one. */
  get(key: K): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    this.map.delete(key);
    this.map.set(key, e);
    return e.v;
  }

  /** Keeps `value`, dropping the least recently used ones beyond the limits (a value heavier than all of it is not kept). */
  set(key: K, value: V): void {
    this.delete(key);
    const w = this.weigh(value);
    if (w > this.maxWeight) return;
    this.map.set(key, { v: value, w });
    this.total += w;
    for (const [k, e] of this.map) {
      if (this.map.size <= this.maxEntries && this.total <= this.maxWeight) break;
      this.map.delete(k);
      this.total -= e.w;
    }
  }

  delete(key: K): void {
    const e = this.map.get(key);
    if (!e) return;
    this.map.delete(key);
    this.total -= e.w;
  }
}
