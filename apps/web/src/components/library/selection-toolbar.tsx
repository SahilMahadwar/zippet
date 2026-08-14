import { ConfirmDialog } from "@/components/confirm-dialog";
import { ExportMenu } from "@/components/library/export-menu";
import { FolderPicker } from "@/components/folders/folder-picker";
import { TagPicker } from "@/components/tags/tag-picker";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { Selection } from "@/hooks/use-selection";
import type { SaveMutations } from "@/hooks/use-save-mutations";
import type { TagMutations } from "@/hooks/use-tag-mutations";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  Download,
  FolderInput,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { LibraryFilter } from "./library-view";

export function SelectionToolbar({
  selection,
  mutations,
  tagMutations,
  filter,
  loadedCount,
}: {
  selection: Selection;
  mutations: SaveMutations;
  tagMutations: TagMutations;
  filter: LibraryFilter;
  loadedCount: number;
}) {
  const folders = useQuery(orpc.folder.list.queryOptions());
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);

  const { ids, count } = selection;
  const pendingCount = pendingDelete?.length ?? 0;

  const run = (action: () => void) => {
    action();
    selection.clear();
  };

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2 shadow-xs">
      <span className="px-1 font-medium text-sm tabular-nums">
        {count.toLocaleString()} selected
      </span>

      {count < loadedCount ? (
        <Button variant="ghost" size="sm" onClick={selection.selectAll}>
          Select all {loadedCount.toLocaleString()}
        </Button>
      ) : null}

      <Separator orientation="vertical" className="h-6" />

      <TagPicker
        saveIds={ids}
        assignedTagIds={filter.tagIds}
        mutations={tagMutations}
      >
        <Button variant="outline" size="sm">
          <Tag data-icon="inline-start" />
          Tag
        </Button>
      </TagPicker>

      <FolderPicker
        folders={folders.data?.items ?? []}
        includeNone
        onSelect={(folderId) =>
          run(() => mutations.bulkMoveToFolder(ids, folderId))
        }
      >
        <Button variant="outline" size="sm">
          <FolderInput data-icon="inline-start" />
          Move
        </Button>
      </FolderPicker>

      <Button
        variant="outline"
        size="sm"
        onClick={() => run(() => mutations.bulkSetFavorite(ids, true))}
      >
        <Star data-icon="inline-start" />
        Favorite
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={() => run(() => mutations.bulkSetStatus(ids, "archived"))}
      >
        <Archive data-icon="inline-start" />
        Archive
      </Button>

      <ExportMenu saveIds={ids} includeArchived>
        <Button variant="outline" size="sm">
          <Download data-icon="inline-start" />
          Export
        </Button>
      </ExportMenu>

      <Button
        variant="destructive"
        size="sm"
        // Snapshot taken here, so what the dialog names is exactly what it
        // deletes even if the selection moves behind it.
        onClick={() => setPendingDelete([...ids])}
      >
        <Trash2 data-icon="inline-start" />
        Delete
      </Button>

      <Button
        variant="ghost"
        size="icon-sm"
        className="ml-auto"
        aria-label="Clear selection"
        onClick={selection.clear}
      >
        <X />
      </Button>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete ${pendingCount.toLocaleString()} ${
          pendingCount === 1 ? "save" : "saves"
        }?`}
        description="This can't be undone. Archiving keeps a save out of the way instead."
        confirmLabel="Delete"
        onConfirm={() => {
          if (pendingDelete) run(() => mutations.bulkRemove(pendingDelete));
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
