import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";
import { Archive } from "lucide-react";

export const Route = createFileRoute("/_dashboard/archive")({
  component: ArchivePage,
});

function ArchivePage() {
  return (
    <LibraryView
      title="Archive"
      description="Out of the way, but never deleted — un-archive any of these at any time."
      filter={{ status: "archived" }}
      empty={{
        icon: Archive,
        title: "Nothing archived",
        description:
          "Archiving clears a save out of your other views without losing it.",
        action: { label: "Browse all saves", to: "/" },
      }}
    />
  );
}
