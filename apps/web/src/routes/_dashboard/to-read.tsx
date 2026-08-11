import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";

export const Route = createFileRoute("/_dashboard/to-read")({
  component: ToReadPage,
});

function ToReadPage() {
  return (
    <LibraryView
      title="To-read queue"
      description="Saves you've queued up to read. Distinct from favorites and archive."
      filter={{ status: "to_read" }}
      empty={{
        icon: BookOpen,
        title: "Your queue is empty",
        description:
          "Move a save into the to-read queue from its card to line it up here.",
        action: { label: "Browse all saves", to: "/" },
      }}
    />
  );
}
