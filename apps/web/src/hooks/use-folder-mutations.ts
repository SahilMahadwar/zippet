import { settleSaves } from "@/hooks/use-save-mutations";
import { orpc, queryClient } from "@/utils/orpc";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";

function refreshFolders() {
  void queryClient.invalidateQueries({ queryKey: orpc.folder.list.key() });
}

export function useFolderMutations() {
  const create = useMutation(
    orpc.folder.create.mutationOptions({
      onError: () => toast.error("Couldn't create that folder"),
      onSuccess: refreshFolders,
    }),
  );

  const rename = useMutation(
    orpc.folder.rename.mutationOptions({
      onError: () => toast.error("Couldn't rename that folder"),
      onSuccess: refreshFolders,
    }),
  );

  const move = useMutation(
    orpc.folder.move.mutationOptions({
      onError: () => toast.error("Couldn't move that folder"),
      onSuccess: refreshFolders,
    }),
  );

  const remove = useMutation(
    orpc.folder.remove.mutationOptions({
      onError: () => toast.error("Couldn't delete that folder"),
      onSuccess: () => {
        refreshFolders();

        settleSaves();
      },
    }),
  );

  return useMemo(
    () => ({
      createFolder: (name: string, parentId: string | null = null) =>
        create.mutate({ name, parentId }),
      renameFolder: (id: string, name: string) => rename.mutate({ id, name }),
      moveFolder: (id: string, parentId: string | null) =>
        move.mutate({ id, parentId }),
      deleteFolder: (id: string) => remove.mutate({ id }),
    }),
    [create.mutate, rename.mutate, move.mutate, remove.mutate],
  );
}

export type FolderMutations = ReturnType<typeof useFolderMutations>;
