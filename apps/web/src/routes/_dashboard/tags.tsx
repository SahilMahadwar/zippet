import { UpcomingSection } from "@/components/library/upcoming-section";
import { createFileRoute } from "@tanstack/react-router";
import { Hash } from "lucide-react";

export const Route = createFileRoute("/_dashboard/tags")({
  component: TagsPage,
});

function TagsPage() {
  return (
    <UpcomingSection
      title="Tags"
      description="Every tag across your library, with counts."
      icon={Hash}
      emptyTitle="No tags yet"
      emptyDescription="Saves get tagged by topic automatically once enrichment runs, and you can add your own on top."
    />
  );
}
