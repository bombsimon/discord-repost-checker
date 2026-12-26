export type Ranked<Value> = { value: Value; count: number };

/** Count values, most common first. Ties are ordered by value to keep results stable. */
export function rank<Value extends string | number>(
  values: Iterable<Value>,
): Ranked<Value>[] {
  const counts = new Map<Value, number>();

  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort(
      (left, right) =>
        right.count - left.count || (left.value < right.value ? -1 : 1),
    );
}

export function mostCommon<Value extends string | number>(
  values: Iterable<Value>,
): Value | null {
  return rank(values)[0]?.value ?? null;
}

export function percentage(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part * 100) / whole);
}
