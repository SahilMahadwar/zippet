import { LibraryView } from "@/components/library/library-view";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Folder } from "lucide-react";
import { useMemo } from "react";

export const Route = createFileRoute("/_dashboard/folders/$folderId")({
  component: FolderPage,
});

function FolderPage() {
  const { folderId } = Route.useParams();
  const folders = useQuery(orpc.folder.list.queryOptions());
  const folder = folders.data?.items.find((item) => item.id === folderId);

  const filter = useMemo(() => ({ folderId }), [folderId]);

  return (
    <LibraryView
      key={folderId}
      title={folder?.name ?? "Folder"}
      // Saves filed in a nested folder belong to that folder, not this one.
      description="Saves filed directly in this folder."
      filter={filter}
      empty={{
        icon: Folder,
        title: "Nothing filed here yet",
        description:
          "Select saves in the library and move them into this folder.",
        action: { label: "Browse all saves", to: "/" },
      }}
    />
  );
}
