import type { LibraryFilter } from "@/components/library/library-view";
import { BULK_CHUNK_SIZE } from "@/lib/constants";
import { orpc, queryClient } from "@/utils/orpc";
import type { InfiniteData } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Save, SaveStatus } from "server";
import { toast } from "sonner";

type ListPage = { items: Save[]; total: number; nextCursor: string | null };
type ListData = InfiniteData<ListPage>;

function matchesFilter(save: Save, filter: LibraryFilter) {
  // Before the status branches — they return early and would swallow this.
  if (filter.folderId !== undefined && save.folderId !== filter.folderId) {
    return false;
  }
  if (filter.status) return save.status === filter.status;
  if (save.status === "archived") return false;
  if (filter.favoritesOnly) return save.isFavorite;
  return true;
}

function patchSaves(
  ids: ReadonlySet<string>,
  changes: Partial<Save>,
  filter: LibraryFilter,
) {
  queryClient.setQueriesData<ListData>(
    { queryKey: orpc.save.list.key({ type: "infinite" }) },
    (data) => {
      if (!data) return data;
      let dropped = 0;

      const pages = data.pages.map((page) => {
        const items: Save[] = [];
        for (const item of page.items) {
          if (!ids.has(item.id)) {
            items.push(item);
            continue;
          }
          const patched = { ...item, ...changes };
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

export function dropSaves(ids: ReadonlySet<string>) {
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
}

export function rollbackSaves() {
  void queryClient.invalidateQueries({ queryKey: orpc.save.list.key() });
  void queryClient.invalidateQueries({ queryKey: orpc.save.counts.key() });
}

function inChunks(ids: string[]) {
  const chunks: string[][] = [];
  for (let index = 0; index < ids.length; index += BULK_CHUNK_SIZE) {
    chunks.push(ids.slice(index, index + BULK_CHUNK_SIZE));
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
