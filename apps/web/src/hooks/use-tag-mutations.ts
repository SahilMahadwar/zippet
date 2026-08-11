import type { LibraryFilter } from "@/components/library/library-view";
import {
  dropSaves,
  rollbackSaves,
  settleSaves,
} from "@/hooks/use-save-mutations";
import { BULK_CHUNK_SIZE } from "@/lib/constants";
import { orpc, queryClient } from "@/utils/orpc";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";

function refreshTags() {
  void queryClient.invalidateQueries({ queryKey: orpc.tag.list.key() });
}

function inChunks(ids: string[]) {
  const chunks: string[][] = [];
  for (let index = 0; index < ids.length; index += BULK_CHUNK_SIZE) {
    chunks.push(ids.slice(index, index + BULK_CHUNK_SIZE));
  }
  return chunks;
}

export function useTagMutations(filter: LibraryFilter = {}) {
  const assign = useMutation(
    orpc.tag.assign.mutationOptions({
      onError: () => toast.error("Couldn't add that tag"),
      onSuccess: () => {
        refreshTags();
        settleSaves();
      },
    }),
  );

  const unassign = useMutation(
    orpc.tag.unassign.mutationOptions({
      onMutate: ({ saveIds, tagIds }) => {
        if (filter.tagIds?.some((id) => tagIds.includes(id))) {
          dropSaves(new Set(saveIds));
        }
      },
      onError: () => {
        toast.error("Couldn't remove that tag");
        rollbackSaves();
      },
      onSuccess: () => {
        refreshTags();
        settleSaves();
      },
    }),
  );

  const rename = useMutation(
    orpc.tag.rename.mutationOptions({
      onError: () => toast.error("Couldn't rename that tag"),
      onSuccess: refreshTags,
    }),
  );

  const remove = useMutation(
    orpc.tag.remove.mutationOptions({
      onError: () => toast.error("Couldn't delete that tag"),
      onSuccess: () => {
        refreshTags();
        settleSaves();
      },
    }),
  );

  return useMemo(
    () => ({
      addTag: (saveIds: string[], tag: { id?: string; name?: string }) => {
        for (const chunk of inChunks(saveIds)) {
          assign.mutate({
            saveIds: chunk,
            tagIds: tag.id ? [tag.id] : undefined,
            names: tag.name ? [tag.name] : undefined,
          });
        }
      },
      removeTag: (saveIds: string[], tagId: string) => {
        for (const chunk of inChunks(saveIds)) {
          unassign.mutate({ saveIds: chunk, tagIds: [tagId] });
        }
      },
      renameTag: (id: string, name: string) => rename.mutate({ id, name }),
      deleteTag: (id: string) => remove.mutate({ id }),
    }),
    [assign.mutate, unassign.mutate, rename.mutate, remove.mutate],
  );
}

export type TagMutations = ReturnType<typeof useTagMutations>;
