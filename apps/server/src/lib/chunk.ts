const MAX_BOUND_PARAMS = 80;

/** Splits an id list so a single `in (...)` stays under the ceiling. */
export function idChunks<T>(ids: readonly T[]): T[][] {
  return chunk(ids, MAX_BOUND_PARAMS);
}

/** Splits rows for a multi-row insert, where each row binds one parameter per
 * column — including the ones a `$defaultFn` fills in. */
export function rowChunks<T>(rows: readonly T[], columnsPerRow: number): T[][] {
  return chunk(rows, Math.floor(MAX_BOUND_PARAMS / columnsPerRow));
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}
