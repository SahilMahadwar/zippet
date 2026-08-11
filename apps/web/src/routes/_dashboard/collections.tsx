import { UpcomingSection } from "@/components/library/upcoming-section";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_dashboard/collections")({
  component: CollectionsPage,
});

function CollectionsPage() {
  return (
    <UpcomingSection
      title="Smart Collections"
      description="Groups that build themselves from what your saves are actually about."
      icon={Sparkles}
      emptyTitle="No collections yet"
      emptyDescription="Collections form on their own once enrichment starts reading your saves. Keep saving — they'll appear here."
    />
  );
}
