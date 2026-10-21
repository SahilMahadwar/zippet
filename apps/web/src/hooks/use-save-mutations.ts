import type { LibraryFilter } from "@/components/library/library-view";
import { orpc, queryClient } from "@/utils/orpc";
import type { InfiniteData } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import type {
  ForYouToday,
  Save,
  SaveListItem,
  SaveStatus,
} from "server";
import { MAX_BULK_IDS } from "server/constants";
import { toast } from "sonner";

type ListPage = {
  items: SaveListItem[];
  total: number;
  nextCursor: string | null;
};
type ListData = InfiniteData<ListPage>;
type SearchData = { items: SaveListItem[]; total: number };

function matchesFilter(save: SaveListItem, filter: LibraryFilter) {
  // Before the status branches — they return early and would swallow these.
  if (filter.folderId !== undefined && save.folderId !== filter.folderId) {
    return false;
  }
  if (filter.tagIds?.length) {
    const ids = filter.tagIds;
    const matched = save.tags.filter((tag) => ids.includes(tag.id));
    if (filter.tagMode === "all") {
      if (matched.length < ids.length) return false;
    } else if (!matched.length) return false;
  }

  const collectionIds = [
    ...(filter.collectionId ? [filter.collectionId] : []),
    ...(filter.collectionIds ?? []),
  ];
  if (collectionIds.length) {
    const has = save.collections.some((item) =>
      collectionIds.includes(item.id),
    );
    if (!has) return false;
  }

  const savedAt = new Date(save.savedAt).getTime();
  if (filter.savedAfter !== undefined && savedAt < filter.savedAfter) {
    return false;
  }
  if (filter.savedBefore !== undefined && savedAt > filter.savedBefore) {
    return false;
  }

  if (
    filter.sourceTypes?.length &&
    !filter.sourceTypes.includes(save.sourceType)
  ) {
    return false;
  }

  if (filter.status) return save.status === filter.status;
  if (save.status === "archived") return false;
  if (filter.favoritesOnly) return save.isFavorite;
  return true;
}

function patchSearchResults(
  ids: ReadonlySet<string>,
  patch: (save: SaveListItem) => SaveListItem,
  filter: LibraryFilter,
) {
  queryClient.setQueriesData<SearchData>(
    { queryKey: orpc.save.search.key() },
    (data) => {
      if (!data) return data;

      const items: SaveListItem[] = [];
      for (const item of data.items) {
        if (!ids.has(item.id)) {
          items.push(item);
          continue;
        }
        const patched = patch(item);
        if (matchesFilter(patched, filter)) items.push(patched);
      }

      return { items, total: items.length };
    },
  );
}

/**
 * For You holds its own copy of a save, so starring or archiving from a pick
 * has to reach it too or the card sits there showing the old state.
 *
 * The library's filter is deliberately not applied: a pick is the day's set,
 * not a query, and archiving something should not make it vanish mid-glance.
 */
function patchForYouPicks(
  ids: ReadonlySet<string>,
  patch: (save: SaveListItem) => SaveListItem,
) {
  queryClient.setQueriesData<ForYouToday>(
    { queryKey: orpc.forYou.today.key() },
    (data) =>
      data
        ? {
            ...data,
            picks: data.picks.map((pick) =>
              ids.has(pick.id) ? { ...pick, ...patch(pick) } : pick,
            ),
          }
        : data,
  );
}

export function patchEachSave(
  ids: ReadonlySet<string>,
  patch: (save: SaveListItem) => SaveListItem,
  filter: LibraryFilter,
) {
  patchSearchResults(ids, patch, filter);
  patchForYouPicks(ids, patch);

  queryClient.setQueriesData<ListData>(
    { queryKey: orpc.save.list.key({ type: "infinite" }) },
    (data) => {
      if (!data) return data;
      let dropped = 0;

      const pages = data.pages.map((page) => {
        const items: SaveListItem[] = [];
        for (const item of page.items) {
          if (!ids.has(item.id)) {
            items.push(item);
            continue;
          }
          const patched = patch(item);
          if (matchesFilter(patched, filter)) items.push(patched);
          else dropped++;
        }
        return { ...page, items };
      });

      return {
        ...data,
        pages: pages.map((page) => ({
          ...page,
          total: Math.max(0, page.total - dropped),
        })),
      };
    },
  );
}

function patchSaves(
  ids: ReadonlySet<string>,
  changes: Partial<SaveListItem>,
  filter: LibraryFilter,
) {
  patchEachSave(ids, (save) => ({ ...save, ...changes }), filter);
}

export function dropSaves(ids: ReadonlySet<string>) {
  // A deleted save left in today's picks would 404 the moment it was clicked.
  queryClient.setQueriesData<ForYouToday>(
    { queryKey: orpc.forYou.today.key() },
    (data) =>
      data
        ? { ...data, picks: data.picks.filter((pick) => !ids.has(pick.id)) }
        : data,
  );

  queryClient.setQueriesData<SearchData>(
    { queryKey: orpc.save.search.key() },
    (data) => {
      if (!data) return data;
      const items = data.items.filter((item) => !ids.has(item.id));
      return { items, total: items.length };
    },
  );

  queryClient.setQueriesData<ListData>(
    { queryKey: orpc.save.list.key({ type: "infinite" }) },
    (data) => {
      if (!data) return data;

      let removed = 0;

      const pages = data.pages.map((page) => ({
        ...page,
        items: page.items.filter((item) => {
          if (!ids.has(item.id)) return true;
          removed++;
          return false;
        }),
      }));

      return {
        ...data,
        pages: pages.map((page) => ({
          ...page,
          total: Math.max(0, page.total - removed),
        })),
      };
    },
  );
}

export function settleSaves() {
  void queryClient.invalidateQueries({ queryKey: orpc.save.counts.key() });

  void queryClient.invalidateQueries({
    queryKey: orpc.save.list.key(),
    refetchType: "none",
  });
  void queryClient.invalidateQueries({
    queryKey: orpc.save.search.key(),
    refetchType: "none",
  });
}

export function rollbackSaves() {
  void queryClient.invalidateQueries({ queryKey: orpc.save.list.key() });
  void queryClient.invalidateQueries({ queryKey: orpc.save.search.key() });
  void queryClient.invalidateQueries({ queryKey: orpc.save.counts.key() });
}

export function inChunks(ids: string[]) {
  const chunks: string[][] = [];
  for (let index = 0; index < ids.length; index += MAX_BULK_IDS) {
    chunks.push(ids.slice(index, index + MAX_BULK_IDS));
  }
  return chunks;
}

function plural(count: number) {
  return count === 1 ? "save" : "saves";
}

export function useSaveMutations(filter: LibraryFilter) {
  const update = useMutation(
    orpc.save.update.mutationOptions({
      onMutate: ({ id, ...changes }) =>
        patchSaves(new Set([id]), changes, filter),
      onError: () => {
        toast.error("Couldn't update that save");
        rollbackSaves();
      },
      onSuccess: settleSaves,
    }),
  );

  const remove = useMutation(
    orpc.save.remove.mutationOptions({
      onMutate: ({ id }) => dropSaves(new Set([id])),
      onError: () => {
        toast.error("Couldn't delete that save");
        rollbackSaves();
      },
      onSuccess: settleSaves,
    }),
  );

  const bulkUpdate = useMutation(
    orpc.save.bulkUpdate.mutationOptions({
      onMutate: ({ ids, ...changes }) =>
        patchSaves(new Set(ids), changes, filter),
      onError: (_error, { ids }) => {
        toast.error(`Couldn't update ${ids.length} ${plural(ids.length)}`);
        rollbackSaves();
      },
      onSuccess: settleSaves,
    }),
  );

  const bulkRemove = useMutation(
    orpc.save.bulkRemove.mutationOptions({
      onMutate: ({ ids }) => dropSaves(new Set(ids)),
      onError: (_error, { ids }) => {
        toast.error(`Couldn't delete ${ids.length} ${plural(ids.length)}`);
        rollbackSaves();
      },
      onSuccess: settleSaves,
    }),
  );

  return useMemo(() => {
    const bulkPatch = (
      ids: string[],
      changes: {
        status?: SaveStatus;
        isFavorite?: boolean;
        folderId?: string | null;
      },
    ) => {
      for (const chunk of inChunks(ids)) {
        bulkUpdate.mutate({ ids: chunk, ...changes });
      }
    };

    return {
      setFavorite: (save: Save, isFavorite: boolean) =>
        update.mutate({ id: save.id, isFavorite }),
      setStatus: (save: Save, status: SaveStatus) =>
        update.mutate({ id: save.id, status }),
      remove: (save: Save) => remove.mutate({ id: save.id }),

      moveToFolder: (save: Save, folderId: string | null) =>
        bulkPatch([save.id], { folderId }),

      bulkSetFavorite: (ids: string[], isFavorite: boolean) =>
        bulkPatch(ids, { isFavorite }),
      bulkSetStatus: (ids: string[], status: SaveStatus) =>
        bulkPatch(ids, { status }),
      bulkMoveToFolder: (ids: string[], folderId: string | null) =>
        bulkPatch(ids, { folderId }),
      bulkRemove: (ids: string[]) => {
        for (const chunk of inChunks(ids)) bulkRemove.mutate({ ids: chunk });
      },
    };
  }, [update.mutate, remove.mutate, bulkUpdate.mutate, bulkRemove.mutate]);
}

export type SaveMutations = ReturnType<typeof useSaveMutations>;
