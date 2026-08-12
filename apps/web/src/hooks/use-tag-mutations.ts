import type { LibraryFilter } from "@/components/library/library-view";
import {
  inChunks,
  patchEachSave,
  rollbackSaves,
  settleSaves,
} from "@/hooks/use-save-mutations";
import { orpc, queryClient } from "@/utils/orpc";
import { ORPCError } from "@orpc/client";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";

function refreshTags() {
  void queryClient.invalidateQueries({ queryKey: orpc.tag.list.key() });
}

export function useTagMutations(filter: LibraryFilter = {}) {
  const assign = useMutation(
    orpc.tag.assign.mutationOptions({
      onError: () => toast.error("Couldn't add that tag"),

      onSuccess: ({ tags }, { saveIds }) => {
        patchEachSave(
          new Set(saveIds),
          (save) => {
            const fresh = tags.filter(
              (tag) => !save.tags.some((held) => held.id === tag.id),
            );
            if (!fresh.length) return save;
            return {
              ...save,
              tags: [...save.tags, ...fresh].sort((a, b) =>
                a.name.localeCompare(b.name),
              ),
            };
          },
          filter,
        );
        refreshTags();
        settleSaves();
      },
    }),
  );

  const unassign = useMutation(
    orpc.tag.unassign.mutationOptions({
      onMutate: ({ saveIds, tagIds }) => {
        patchEachSave(
          new Set(saveIds),
          (save) => ({
            ...save,
            tags: save.tags.filter((tag) => !tagIds.includes(tag.id)),
          }),
          filter,
        );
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
      onError: (error) =>
        toast.error(
          error instanceof ORPCError && error.code === "CONFLICT"
            ? "A tag with that name already exists"
            : "Couldn't rename that tag",
        ),
      onSuccess: () => {
        refreshTags();
        settleSaves();
      },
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
