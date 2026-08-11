import { LibraryView } from "@/components/library/library-view";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Hash } from "lucide-react";
import { useMemo } from "react";

export const Route = createFileRoute("/_dashboard/tags/$tagId")({
  component: TagPage,
});

function TagPage() {
  const { tagId } = Route.useParams();
  const tags = useQuery(orpc.tag.list.queryOptions({ input: {} }));
  const tag = tags.data?.items.find((item) => item.id === tagId);

  // A new array each render would change the list query's key on every paint.
  const filter = useMemo(() => ({ tagIds: [tagId] }), [tagId]);

  return (
    <LibraryView
      key={tagId}
      title={tag?.name ?? "Tag"}
      description="Saves carrying this tag."
      filter={filter}
      empty={{
        icon: Hash,
        title: "Nothing carries this tag",
        description:
          "Add it to a save from the save's card, or pick a different tag.",
        action: { label: "All tags", to: "/tags" },
      }}
    />
  );
}
