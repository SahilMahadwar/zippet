import { SaveCard } from "@/components/library/save-card";
import {
  LibraryToolbar,
  type LibrarySort,
} from "@/components/library/library-toolbar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { orpc } from "@/utils/orpc";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SaveStatus, SourceType } from "server";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 200;

export type LibraryFilter = {
  status?: SaveStatus;
  savedWithinDays?: number;
  favoritesOnly?: boolean;
};

export function LibraryView({
  title,
  description,
  filter,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  description: string;
  filter: LibraryFilter;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sourceTypes, setSourceTypes] = useState<SourceType[]>([]);
  const [sort, setSort] = useState<LibrarySort>("newest");

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedQuery(query),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [query]);

  const saves = useInfiniteQuery(
    orpc.save.list.infiniteOptions({
      input: (cursor: string | undefined) => ({
        ...filter,
        limit: PAGE_SIZE,
        cursor,
        sort,
        q: debouncedQuery || undefined,
        sourceTypes: sourceTypes.length ? sourceTypes : undefined,
      }),
      initialPageParam: undefined,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),
  );

  const items = saves.data?.pages.flatMap((page) => page.items) ?? [];
  const total = saves.data?.pages[0]?.total ?? 0;
  const isFiltered =
    Boolean(debouncedQuery) || sourceTypes.length > 0;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
        <header className="flex flex-col gap-1">
          <div className="flex items-baseline gap-2">
            <h1 className="font-heading font-semibold text-2xl tracking-tight">
              {title}
            </h1>
            {saves.isPending ? (
              <Skeleton className="h-5 w-12" />
            ) : (
              <span className="text-muted-foreground text-sm tabular-nums">
                {total.toLocaleString()}
              </span>
            )}
          </div>
          <p className="text-muted-foreground text-sm">{description}</p>
        </header>

        <LibraryToolbar
          query={query}
          onQueryChange={setQuery}
          sourceTypes={sourceTypes}
          onSourceTypesChange={setSourceTypes}
          sort={sort}
          onSortChange={setSort}
        />

        {saves.isPending ? (
          <SaveListSkeleton />
        ) : items.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>
                {isFiltered ? "No saves match those filters" : emptyTitle}
              </EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? "Clear the search or source chips to see everything again."
                  : emptyDescription}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((save) => (
              <SaveCard key={save.id} save={save} />
            ))}
            <LoadMore
              hasNextPage={saves.hasNextPage}
              isFetchingNextPage={saves.isFetchingNextPage}
              onLoadMore={saves.fetchNextPage}
              loaded={items.length}
              total={total}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function SaveListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-40 w-full rounded-2xl" />
      ))}
    </div>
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
      { rootMargin: "600px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, onLoadMore]);

  if (!hasNextPage) {
    return (
      <p className="py-4 text-center text-muted-foreground text-sm">
        {loaded.toLocaleString()} of {total.toLocaleString()} shown
      </p>
    );
  }

  return (
    <div ref={sentinel} className="flex justify-center py-4">
      {isFetchingNextPage ? (
        <Spinner />
      ) : (
        <Button variant="outline" onClick={onLoadMore}>
          Load more
        </Button>
      )}
    </div>
  );
}
