import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/to-read")({
  component: ToReadPage,
});

function ToReadPage() {
  return (
    <LibraryView
      title="To-read queue"
      description="Saves you've queued up to read. Distinct from favorites and archive."
      filter={{ status: "to_read" }}
      emptyTitle="Your queue is empty"
      emptyDescription="Move a save into the to-read queue from its card to line it up here."
    />
  );
}
