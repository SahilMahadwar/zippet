import { LibraryView } from "@/components/library/library-view";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { useMemo } from "react";

export const Route = createFileRoute("/_dashboard/collections/$collectionId")({
  component: CollectionPage,
});

function CollectionPage() {
  const { collectionId } = Route.useParams();
  const collections = useQuery(orpc.collection.list.queryOptions({ input: {} }));
  const collection = collections.data?.items.find(
    (item) => item.id === collectionId,
  );

  const filter = useMemo(() => ({ collectionId }), [collectionId]);

  return (
    <LibraryView
      key={collectionId}
      title={collection?.name ?? "Collection"}
      description={
        collection?.description ?? "Saves grouped into this collection."
      }
      filter={filter}
      empty={{
        icon: Sparkles,
        title: "This collection is empty",
        description:
          "Collections fill up as saves are read through and grouped by what they're about.",
        action: { label: "All collections", to: "/collections" },
      }}
    />
  );
}
