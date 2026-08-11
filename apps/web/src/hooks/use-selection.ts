import { useCallback, useMemo, useRef, useState } from "react";
import type { Save } from "server";

export function useSelection(items: Save[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const anchorRef = useRef<string | null>(null);

  const orderRef = useRef<string[]>([]);
  orderRef.current = items.map((item) => item.id);

  const select = useCallback((id: string, extendRange: boolean) => {
    const order = orderRef.current;
    const anchor = anchorRef.current;
    const from = extendRange && anchor ? order.indexOf(anchor) : -1;
    const to = from === -1 ? -1 : order.indexOf(id);

    if (to === -1) anchorRef.current = id;

    setSelected((previous) => {
      const next = new Set(previous);

      if (to !== -1) {
        const [start, end] = from < to ? [from, to] : [to, from];
        for (let index = start; index <= end; index++) next.add(order[index]!);
        return next;
      }

      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(orderRef.current));
  }, []);

  const clear = useCallback(() => {
    anchorRef.current = null;
    setSelected(new Set());
  }, []);

  const ids = useMemo(() => [...selected], [selected]);

  return { selected, ids, count: selected.size, select, selectAll, clear };
}

export type Selection = ReturnType<typeof useSelection>;
