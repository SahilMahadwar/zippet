import { CollectionEditDialog } from "@/components/collections/collection-edit-dialog";
import { CollectionMergeDialog } from "@/components/collections/collection-merge-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { BrowsePage } from "@/components/library/browse-page";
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
import { useCollectionMutations } from "@/hooks/use-collection-mutations";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Merge, MoreHorizontal, Pencil, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import type { CollectionListItem } from "server";

export const Route = createFileRoute("/_dashboard/collections/")({
  component: CollectionsPage,
});

function CollectionsPage() {
  const collections = useQuery(orpc.collection.list.queryOptions({ input: {} }));
  const mutations = useCollectionMutations();

  const [editing, setEditing] = useState<CollectionListItem | null>(null);
  const [merging, setMerging] = useState<CollectionListItem | null>(null);
  const [deleting, setDeleting] = useState<CollectionListItem | null>(null);

  const items = collections.data?.items ?? [];

  return (
    <BrowsePage
      title="Smart Collections"
      description="Groups that build themselves from what your saves are actually about."
    >
      {collections.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Sparkles />
            </EmptyMedia>
            <EmptyTitle>No collections yet</EmptyTitle>
            <EmptyDescription>
              Collections form on their own once your saves have been read
              through. Keep saving — they'll appear here.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" asChild>
              <Link to="/">Browse all saves</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((collection) => (
            <div
              key={collection.id}
              className="flex items-center gap-2 rounded-lg border p-2"
            >
              <Button
                variant="ghost"
                className="h-auto min-w-0 flex-1 justify-start whitespace-normal text-left"
                asChild
              >
                <Link
                  to="/collections/$collectionId"
                  params={{ collectionId: collection.id }}
                >
                  <Sparkles data-icon="inline-start" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-medium">
                      {collection.name}
                    </span>
                    {collection.description ? (
                      <span className="truncate text-muted-foreground text-sm">
                        {collection.description}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </Button>

              <span className="text-muted-foreground text-sm tabular-nums">
                {collection.count.toLocaleString()}
              </span>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Actions for ${collection.name}`}
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={() => setEditing(collection)}>
                      <Pencil />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setMerging(collection)}>
                      <Merge />
                      Merge into…
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setDeleting(collection)}
                  >
                    <Trash2 />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

            </div>
          ))}
        </div>
      )}

      <CollectionEditDialog
        collection={editing}
        onOpenChange={(open) => !open && setEditing(null)}
        onSubmit={(changes) =>
          editing && mutations.updateCollection(editing.id, changes)
        }
      />

      <CollectionMergeDialog
        source={merging}
        collections={items}
        onOpenChange={(open) => !open && setMerging(null)}
        onSelect={(targetId) => {
          if (merging) mutations.mergeCollections(merging.id, targetId);
          setMerging(null);
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete the collection “${deleting.name}”?` : ""}
        description={
          deleting
            ? `The ${deleting.count.toLocaleString()} ${
                deleting.count === 1 ? "save" : "saves"
              } in it stay in your library — only the grouping goes.`
            : ""
        }
        confirmLabel="Delete collection"
        onConfirm={() => {
          if (deleting) mutations.deleteCollection(deleting.id);
          setDeleting(null);
        }}
      />
    </BrowsePage>
  );
}
