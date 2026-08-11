import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";
import { Clock } from "lucide-react";

export const Route = createFileRoute("/_dashboard/recent")({
  component: RecentPage,
});

function RecentPage() {
  return (
    <LibraryView
      title="Recently added"
      description="Saved in the last 7 days."
      filter={{ savedWithinDays: 7 }}
      empty={{
        icon: Clock,
        title: "Nothing new this week",
        description: "Saves from the last seven days collect here.",
        action: { label: "Browse all saves", to: "/" },
      }}
    />
  );
}
