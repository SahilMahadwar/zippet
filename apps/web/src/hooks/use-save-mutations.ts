import type { LibraryFilter } from "@/components/library/library-view";
import { orpc, queryClient } from "@/utils/orpc";
import type { InfiniteData } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import type { Save, SaveStatus } from "server";

type ListPage = { items: Save[]; total: number; nextCursor: string | null };
type ListData = InfiniteData<ListPage>;

function matchesFilter(save: Save, filter: LibraryFilter) {
  if (filter.status) return save.status === filter.status;
  if (save.status === "archived") return false;
  if (filter.favoritesOnly) return save.isFavorite;
  return true;
}

export function useSaveMutations(filter: LibraryFilter) {
  const patchLists = (id: string, changes: Partial<Save>) => {
    queryClient.setQueriesData<ListData>(
      { queryKey: orpc.save.list.key({ type: "infinite" }) },
      (data) => {
        if (!data) return data;
        let dropped = 0;

        const pages = data.pages.map((page) => {
          const items: Save[] = [];
          for (const item of page.items) {
            if (item.id !== id) {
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
  };

  const dropFromLists = (id: string) => {
    queryClient.setQueriesData<ListData>(
      { queryKey: orpc.save.list.key({ type: "infinite" }) },
      (data) => {
        if (!data) return data;
        const removed = data.pages.some((page) =>
          page.items.some((item) => item.id === id),
        );
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter((item) => item.id !== id),
            total: Math.max(0, page.total - (removed ? 1 : 0)),
          })),
        };
      },
    );
  };

  const settle = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.save.counts.key() });
    void queryClient.invalidateQueries({
      queryKey: orpc.save.list.key(),
      refetchType: "none",
    });
  };

  const rollback = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.save.list.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.save.counts.key() });
  };

  const update = useMutation(
    orpc.save.update.mutationOptions({
      onMutate: ({ id, ...changes }) => patchLists(id, changes),
      onError: rollback,
      onSuccess: settle,
    }),
  );

  const remove = useMutation(
    orpc.save.remove.mutationOptions({
      onMutate: ({ id }) => dropFromLists(id),
      onError: rollback,
      onSuccess: settle,
    }),
  );

  return {
    setFavorite: (save: Save, isFavorite: boolean) =>
      update.mutate({ id: save.id, isFavorite }),
    setStatus: (save: Save, status: SaveStatus) =>
      update.mutate({ id: save.id, status }),
    remove: (save: Save) => remove.mutate({ id: save.id }),
  };
}

export type SaveMutations = ReturnType<typeof useSaveMutations>;
