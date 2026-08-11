import { ConfirmDialog } from "@/components/confirm-dialog";
import { BrowsePage } from "@/components/library/browse-page";
import { NameDialog } from "@/components/name-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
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
import { useTagMutations } from "@/hooks/use-tag-mutations";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Hash, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TagListItem } from "server";

export const Route = createFileRoute("/_dashboard/tags/")({
  component: TagsPage,
});

function TagsPage() {
  const tags = useQuery(orpc.tag.list.queryOptions({ input: {} }));
  const mutations = useTagMutations();
  const [renaming, setRenaming] = useState<TagListItem | null>(null);
  const [deleting, setDeleting] = useState<TagListItem | null>(null);

  const items = tags.data?.items ?? [];

  return (
    <BrowsePage
      title="Tags"
      description="Every tag across your library, with counts."
    >
      {tags.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Hash />
            </EmptyMedia>
            <EmptyTitle>No tags yet</EmptyTitle>
            <EmptyDescription>
              Tags appear as your saves get read through, and you can add your
              own to any save from its card.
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
          {items.map((tag) => (
            <div
              key={tag.id}
              className="flex items-center gap-2 rounded-lg border p-2"
            >
              <Button variant="ghost" className="min-w-0 flex-1 justify-start" asChild>
                <Link to="/tags/$tagId" params={{ tagId: tag.id }}>
                  <Hash data-icon="inline-start" />
                  <span className="truncate">{tag.name}</span>
                </Link>
              </Button>
              <span className="text-muted-foreground text-sm tabular-nums">
                {tag.count.toLocaleString()}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Actions for ${tag.name}`}
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={() => setRenaming(tag)}>
                      <Pencil />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setDeleting(tag)}
                    >
                      <Trash2 />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      )}

      <NameDialog
        open={renaming !== null}
        onOpenChange={(open) => !open && setRenaming(null)}
        title="Rename tag"
        description="The new name applies everywhere this tag is used."
        label="Name"
        initialValue={renaming?.name ?? ""}
        maxLength={64}
        confirmLabel="Save"
        onSubmit={(name) => renaming && mutations.renameTag(renaming.id, name)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete the tag “${deleting.name}”?` : ""}
        description={
          deleting
            ? `It comes off ${deleting.count.toLocaleString()} ${
                deleting.count === 1 ? "save" : "saves"
              }. No saves are deleted.`
            : ""
        }
        confirmLabel="Delete tag"
        onConfirm={() => {
          if (deleting) mutations.deleteTag(deleting.id);
          setDeleting(null);
        }}
      />
    </BrowsePage>
  );
}
