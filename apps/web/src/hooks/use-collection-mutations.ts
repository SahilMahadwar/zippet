import { settleSaves } from "@/hooks/use-save-mutations";
import { orpc, queryClient } from "@/utils/orpc";
import { ORPCError } from "@orpc/client";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";

function refreshCollections() {
  void queryClient.invalidateQueries({ queryKey: orpc.collection.list.key() });
}

function refreshAll() {
  refreshCollections();
  settleSaves();
}

export function useCollectionMutations() {
  const update = useMutation(
    orpc.collection.update.mutationOptions({
      onError: (error) =>
        toast.error(
          error instanceof ORPCError && error.code === "CONFLICT"
            ? "A collection with that name already exists"
            : "Couldn't update that collection",
        ),
      onSuccess: refreshCollections,
    }),
  );

  const merge = useMutation(
    orpc.collection.merge.mutationOptions({
      onError: () => toast.error("Couldn't merge those collections"),
      onSuccess: refreshAll,
    }),
  );

  const remove = useMutation(
    orpc.collection.remove.mutationOptions({
      onError: () => toast.error("Couldn't delete that collection"),
      onSuccess: refreshAll,
    }),
  );

  return useMemo(
    () => ({
      updateCollection: (
        id: string,
        changes: { name?: string; description?: string | null },
      ) => update.mutate({ id, ...changes }),
      mergeCollections: (sourceId: string, targetId: string) =>
        merge.mutate({ sourceIds: [sourceId], targetId }),
      deleteCollection: (id: string) => remove.mutate({ id }),
    }),
    [update.mutate, merge.mutate, remove.mutate],
  );
}

export type CollectionMutations = ReturnType<typeof useCollectionMutations>;
