import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/recent")({
  component: RecentPage,
});

function RecentPage() {
  return (
    <LibraryView
      title="Recently added"
      description="Saved in the last 7 days."
      filter={{ savedWithinDays: 7 }}
      emptyTitle="Nothing new this week"
      emptyDescription="Saves from the last seven days collect here."
    />
  );
}
