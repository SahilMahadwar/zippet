import { BrowsePage } from "@/components/library/browse-page";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_dashboard/collections/")({
  component: CollectionsPage,
});

function CollectionsPage() {
  const collections = useQuery(orpc.collection.list.queryOptions({ input: {} }));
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
            <Button
              key={collection.id}
              variant="outline"
              className="h-auto justify-start whitespace-normal p-3 text-left"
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
                <span className="text-muted-foreground text-sm tabular-nums">
                  {collection.count.toLocaleString()}
                </span>
              </Link>
            </Button>
          ))}
        </div>
      )}
    </BrowsePage>
  );
}
