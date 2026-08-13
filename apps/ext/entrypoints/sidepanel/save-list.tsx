import { Favicon } from "@/components/favicon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { hostLabel } from "@/lib/favicon";
import { type DateBucket, dateBucket, formatRelativeTime } from "@/lib/format";
import { orpc } from "@/lib/orpc";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import type { SaveListItem } from "server";

const PAGE_SIZE = 50;

export function SaveList() {
  const saves = useInfiniteQuery(
    orpc.save.list.infiniteOptions({
      input: (cursor: string | undefined) => ({
        limit: PAGE_SIZE,
        cursor,
        sort: "newest" as const,
      }),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),
  );

  const items = saves.data?.pages.flatMap((page) => page.items) ?? [];
  const total = saves.data?.pages[0]?.total ?? 0;

  const { fetchNextPage } = saves;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  return (
    <Card size="sm" className="flex min-h-0 flex-1 flex-col">
      <CardHeader>
        <CardTitle className="text-sm">Saves</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-hidden">
        {saves.isPending ? <ListSkeleton /> : null}

        {saves.isError ? (
          <div className="flex flex-col items-start gap-1">
            <p className="text-muted-foreground text-sm">
              Couldn't load your saves.
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void saves.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {saves.data && items.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nothing saved yet.</p>
        ) : null}

        {items.length ? (
          <ScrollArea className="-mx-2 h-full">
            <div className="px-2">
              {groupByDay(items).map((group) => (
                <section key={group.label}>
                  <h3 className="bg-card text-muted-foreground sticky top-0 z-10 py-1 text-xs font-medium">
                    {group.label}
                  </h3>
                  <ul className="flex flex-col">
                    {group.items.map((save) => (
                      <li key={save.id}>
                        <SaveRow save={save} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              <LoadMore
                hasNextPage={saves.hasNextPage}
                isFetchingNextPage={saves.isFetchingNextPage}
                onLoadMore={loadMore}
                loaded={items.length}
                total={total}
              />
            </div>
          </ScrollArea>
        ) : null}
      </CardContent>
    </Card>
  );
}

type Group = { label: DateBucket; items: SaveListItem[] };

// The list arrives newest-first, so each bucket is one contiguous run and a
// single pass gets them in order.
function groupByDay(items: SaveListItem[]): Group[] {
  const groups: Group[] = [];

  for (const save of items) {
    const label = dateBucket(save.savedAt);
    const current = groups.at(-1);

    if (current?.label === label) {
      current.items.push(save);
    } else {
      groups.push({ label, items: [save] });
    }
  }

  return groups;
}

function SaveRow({ save }: { save: SaveListItem }) {
  return (
    <a
      href={save.url}
      target="_blank"
      rel="noreferrer noopener"
      className="hover:bg-accent flex items-center gap-2.5 rounded-lg px-2 py-1.5"
    >
      <Favicon url={save.url} sourceType={save.sourceType} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{save.title}</span>
        <span className="text-muted-foreground block truncate text-xs">
          {hostLabel(save.url)} · {formatRelativeTime(save.savedAt)}
        </span>
      </span>
    </a>
  );
}

function LoadMore({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  loaded,
  total,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  loaded: number;
  total: number;
}) {
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onLoadMore();
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, onLoadMore]);

  if (!hasNextPage) {
    return (
      <p className="text-muted-foreground py-3 text-center text-xs">
        {loaded.toLocaleString()} of {total.toLocaleString()} shown
      </p>
    );
  }

  return (
    <div ref={sentinel} className="flex justify-center py-3">
      {isFetchingNextPage ? (
        <Loader2 className="text-muted-foreground size-4 animate-spin" />
      ) : (
        <Button variant="outline" size="sm" onClick={onLoadMore}>
          Load more
        </Button>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <ul className="flex flex-col gap-3">
      {[0, 1, 2].map((row) => (
        <li key={row} className="flex items-center gap-2.5">
          <div className="bg-muted size-5 shrink-0 animate-pulse rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="bg-muted h-3 w-4/5 animate-pulse rounded" />
            <div className="bg-muted h-2.5 w-2/5 animate-pulse rounded" />
          </div>
        </li>
      ))}
    </ul>
  );
}
