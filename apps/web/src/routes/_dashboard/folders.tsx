import { UpcomingSection } from "@/components/library/upcoming-section";
import { createFileRoute } from "@tanstack/react-router";
import { FolderTree } from "lucide-react";

export const Route = createFileRoute("/_dashboard/folders")({
  component: FoldersPage,
});

function FoldersPage() {
  return (
    <UpcomingSection
      title="Folders"
      description="Your own filing, nested however you like."
      icon={FolderTree}
      emptyTitle="No folders yet"
      emptyDescription="Folders are for the structure only you know you need — create one and start moving saves into it."
    />
  );
}
