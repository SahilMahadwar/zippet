import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/")({
  component: AllSavesPage,
});

function AllSavesPage() {
  return (
    <LibraryView
      title="All saves"
      description="Everything you've saved, newest first."
      filter={{}}
      emptyTitle="Nothing saved yet"
      emptyDescription="Install the Moss extension and hit Save to Moss on any page — it'll show up here straight away."
    />
  );
}
