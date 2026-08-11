import { ConfirmDialog } from "@/components/confirm-dialog";
import { FolderPicker } from "@/components/folders/folder-picker";
import { BrowsePage } from "@/components/library/browse-page";
import { NameDialog } from "@/components/name-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useFolderMutations } from "@/hooks/use-folder-mutations";
import {
  buildFolderTree,
  descendantIds,
  flattenFolderTree,
} from "@/lib/folder-tree";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Folder,
  FolderPlus,
  FolderTree,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { FolderListItem } from "server";

const INDENT_PER_LEVEL = 20;

export const Route = createFileRoute("/_dashboard/folders/")({
  component: FoldersPage,
});

type Dialog =
  | { mode: "create"; parentId: string | null; parentName?: string }
  | { mode: "rename"; folder: FolderListItem };

function FoldersPage() {
  const folders = useQuery(orpc.folder.list.queryOptions());
  const mutations = useFolderMutations();

  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [deleting, setDeleting] = useState<FolderListItem | null>(null);

  const items = useMemo(() => folders.data?.items ?? [], [folders.data]);
  const rows = useMemo(
    () => flattenFolderTree(buildFolderTree(items)),
    [items],
  );

  const nested = deleting ? descendantIds(items, deleting.id).size : 0;

  return (
    <BrowsePage
      title="Folders"
      description="Your own filing, nested however you like."
      action={
        <Button
          variant="outline"
          onClick={() => setDialog({ mode: "create", parentId: null })}
        >
          <FolderPlus data-icon="inline-start" />
          New folder
        </Button>
      }
    >
      {folders.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderTree />
            </EmptyMedia>
            <EmptyTitle>No folders yet</EmptyTitle>
            <EmptyDescription>
              Folders are for the structure only you know you need — create one
              and start moving saves into it.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              onClick={() => setDialog({ mode: "create", parentId: null })}
            >
              <FolderPlus data-icon="inline-start" />
              New folder
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map(({ node, depth }) => (
            <div
              key={node.id}
              className="flex items-center gap-2 rounded-lg border p-2"
              style={{ marginInlineStart: depth * INDENT_PER_LEVEL }}
            >
              <Button
                variant="ghost"
                className="min-w-0 flex-1 justify-start"
                asChild
              >
                <Link to="/folders/$folderId" params={{ folderId: node.id }}>
                  <Folder data-icon="inline-start" />
                  <span className="truncate">{node.name}</span>
                </Link>
              </Button>
              <span className="text-muted-foreground text-sm tabular-nums">
                {node.count.toLocaleString()}
              </span>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Actions for ${node.name}`}
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onSelect={() =>
                        setDialog({
                          mode: "create",
                          parentId: node.id,
                          parentName: node.name,
                        })
                      }
                    >
                      <FolderPlus />
                      New folder inside
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => setDialog({ mode: "rename", folder: node })}
                    >
                      <Pencil />
                      Rename
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setDeleting(node)}
                    >
                      <Trash2 />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <FolderPicker
                folders={items}
                excludeIds={
                  new Set([node.id, ...descendantIds(items, node.id)])
                }
                includeNone
                onSelect={(parentId) => mutations.moveFolder(node.id, parentId)}
              >
                <Button variant="ghost" size="sm">
                  Move
                </Button>
              </FolderPicker>
            </div>
          ))}
        </div>
      )}

      <NameDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "rename" ? "Rename folder" : "New folder"}
        description={
          dialog?.mode === "rename"
            ? "Saves stay where they are."
            : dialog?.parentName
              ? `Nested inside ${dialog.parentName}.`
              : "Nested at the top level."
        }
        label="Name"
        initialValue={dialog?.mode === "rename" ? dialog.folder.name : ""}
        maxLength={80}
        confirmLabel={dialog?.mode === "rename" ? "Save" : "Create"}
        onSubmit={(name) => {
          if (!dialog) return;
          if (dialog.mode === "rename")
            mutations.renameFolder(dialog.folder.id, name);
          else mutations.createFolder(name, dialog.parentId);
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete “${deleting.name}”?` : ""}
        description={
          deleting
            ? `${
                nested > 0
                  ? `The ${nested} ${nested === 1 ? "folder" : "folders"} inside it go too. `
                  : ""
              }Any saves filed in ${nested > 0 ? "them" : "it"} become unfiled — nothing is deleted.`
            : ""
        }
        confirmLabel="Delete folder"
        onConfirm={() => {
          if (deleting) mutations.deleteFolder(deleting.id);
          setDeleting(null);
        }}
      />
    </BrowsePage>
  );
}
