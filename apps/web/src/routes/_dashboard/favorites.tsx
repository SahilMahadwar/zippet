import { LibraryView } from "@/components/library/library-view";
import { createFileRoute } from "@tanstack/react-router";
import { Star } from "lucide-react";

export const Route = createFileRoute("/_dashboard/favorites")({
  component: FavoritesPage,
});

function FavoritesPage() {
  return (
    <LibraryView
      title="Favorites"
      description="The saves you've starred."
      filter={{ favoritesOnly: true }}
      empty={{
        icon: Star,
        title: "No favorites yet",
        description:
          "Star a save from its card or detail view and it'll be waiting here.",
        action: { label: "Browse all saves", to: "/" },
      }}
    />
  );
}
