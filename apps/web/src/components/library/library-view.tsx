import {
  LibraryToolbar,
  type LibrarySort,
} from "@/components/library/library-toolbar";
import { SaveCard } from "@/components/library/save-card";
import { SaveDetailSheet } from "@/components/library/save-detail-sheet";
import { SelectionToolbar } from "@/components/library/selection-toolbar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useSaveMutations } from "@/hooks/use-save-mutations";
import { useSelection } from "@/hooks/use-selection";
import { useTagMutations } from "@/hooks/use-tag-mutations";
import { orpc } from "@/utils/orpc";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, type LinkProps } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Inbox, SearchX, type LucideIcon } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { SaveListItem, SaveStatus, SourceType } from "server";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 200;

const ESTIMATED_CARD_HEIGHT = 232;
const CARD_GAP = 12;
const OVERSCAN = 6;

export type LibraryFilter = {
  status?: SaveStatus;
  savedWithinDays?: number;
  favoritesOnly?: boolean;
  tagIds?: string[];
  collectionId?: string;

  folderId?: string | null;
};

export type EmptyState = {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: { label: string; to: LinkProps["to"] };
};

export function LibraryView({
  title,
  description,
  filter,
  empty,
}: {
  title: string;
  description: string;
  filter: LibraryFilter;
  empty: EmptyState;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sourceTypes, setSourceTypes] = useState<SourceType[]>([]);
  const [sort, setSort] = useState<LibrarySort>("newest");
  const [detail, setDetail] = useState<SaveListItem | null>(null);

  const mutations = useSaveMutations(filter);
  const tagMutations = useTagMutations(filter);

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
  const isFiltered = Boolean(debouncedQuery) || sourceTypes.length > 0;

  const selection = useSelection(items);
  const { clear: clearSelection } = selection;

  const folders = useQuery(orpc.folder.list.queryOptions());
  const folderItems = useMemo(() => folders.data?.items ?? [], [folders.data]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [listOffset, setListOffset] = useState(0);
  useLayoutEffect(() => {
    const list = listRef.current;
    const scroller = scrollRef.current;
    if (!list || !scroller) return;

    const offset =
      list.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop;

    setListOffset((previous) =>
      Math.abs(previous - offset) > 1 ? offset : previous,
    );
  });

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_CARD_HEIGHT,
    getItemKey: useCallback(
      (index: number) => items[index]?.id ?? index,
      [items],
    ),
    scrollMargin: listOffset,
    overscan: OVERSCAN,
  });

  // A bulk action must never reach rows the user can no longer see.
  useEffect(() => {
    clearSelection();
  }, [debouncedQuery, sourceTypes, sort, clearSelection]);

  const clearFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setSourceTypes([]);
  };

  const EmptyIcon = empty.icon ?? Inbox;

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto">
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
                {isFiltered ? <SearchX /> : <EmptyIcon />}
              </EmptyMedia>
              <EmptyTitle>
                {isFiltered ? "No saves match those filters" : empty.title}
              </EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? "Nothing here matches the search or source chips."
                  : empty.description}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {isFiltered ? (
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : empty.action ? (
                <Button variant="outline" asChild>
                  <Link to={empty.action.to}>{empty.action.label}</Link>
                </Button>
              ) : null}
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {selection.count > 0 ? (
              <SelectionToolbar
                selection={selection}
                mutations={mutations}
                tagMutations={tagMutations}
                filter={filter}
                loadedCount={items.length}
              />
            ) : null}

            <div
              ref={listRef}
              className="relative w-full"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((row) => {
                const save = items[row.index];
                if (!save) return null;

                return (
                  <div
                    key={row.key}
                    data-index={row.index}
                    ref={virtualizer.measureElement}
                    className="absolute top-0 left-0 w-full"
                    style={{
                      transform: `translateY(${row.start - listOffset}px)`,
                    }}
                  >
                    {/* Carries the gap the flex column used to provide, so it
                        lands inside the measured height. */}
                    <div style={{ paddingBottom: CARD_GAP }}>
                      <SaveCard
                        save={save}
                        mutations={mutations}
                        tagMutations={tagMutations}
                        folders={folderItems}
                        selected={selection.selected.has(save.id)}
                        onSelect={selection.select}
                        onOpenDetail={setDetail}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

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

      <SaveDetailSheet
        save={detail}
        mutations={mutations}
        onOpenChange={(open) => !open && setDetail(null)}
      />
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
