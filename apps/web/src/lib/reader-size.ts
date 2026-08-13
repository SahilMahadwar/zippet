import { useCallback, useEffect, useState } from "react";

export const READER_SIZE_KEY = "moss:reader-size";

export const READER_SIZES = [
  { id: "small", label: "Small", short: "S" },
  { id: "medium", label: "Medium", short: "M" },
  { id: "large", label: "Large", short: "L" },
] as const;

export type ReaderSize = (typeof READER_SIZES)[number]["id"];

export const DEFAULT_READER_SIZE: ReaderSize = "medium";

function isReaderSize(value: string | null): value is ReaderSize {
  return READER_SIZES.some((size) => size.id === value);
}

function apply(size: ReaderSize) {
  const root = document.documentElement;
  if (size === DEFAULT_READER_SIZE) delete root.dataset.readerSize;
  else root.dataset.readerSize = size;
}

export function useReaderSize() {
  const [size, setSize] = useState<ReaderSize>(() => {
    try {
      const stored = localStorage.getItem(READER_SIZE_KEY);
      return isReaderSize(stored) ? stored : DEFAULT_READER_SIZE;
    } catch {
      return DEFAULT_READER_SIZE;
    }
  });

  useEffect(() => {
    apply(size);
  }, [size]);

  const update = useCallback((next: ReaderSize) => {
    setSize(next);
    try {
      localStorage.setItem(READER_SIZE_KEY, next);
    } catch {
      // Storage can be blocked; the size still applies for this session.
    }
  }, []);

  return [size, update] as const;
}
