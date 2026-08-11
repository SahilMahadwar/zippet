import { LibraryView } from "@/components/library/library-view";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { hasSeenSetup } from "@/lib/onboarding";

export const Route = createFileRoute("/_dashboard/")({
  component: AllSavesPage,
});

function AllSavesPage() {
  const counts = useQuery(orpc.save.counts.queryOptions());

  // A brand new account gets the setup flow instead of an empty library.
  if (counts.data?.all === 0 && !hasSeenSetup()) {
    return <Navigate to="/welcome" replace />;
  }

  return (
    <LibraryView
      title="All saves"
      description="Everything you've saved, newest first."
      filter={{}}
      empty={{
        title: "Nothing saved yet",
        description:
          "Install the Moss extension and hit Save to Moss on any page — it'll show up here straight away.",
        action: { label: "Set up capture", to: "/welcome" },
      }}
    />
  );
}
