import { PickCard } from "@/components/for-you/pick-card";
import { BrowsePage } from "@/components/library/browse-page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useForYou } from "@/hooks/use-for-you";
import { useSaveMutations } from "@/hooks/use-save-mutations";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCheck, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_dashboard/for-you")({
  component: ForYouPage,
});

// Stable identity, so the mutation hooks are not rekeyed every render.
const NO_FILTER = {};

function ForYouPage() {
  const { picks, hasCandidates, isPending, dismiss } = useForYou();
  const mutations = useSaveMutations(NO_FILTER);

  return (
    <BrowsePage
      title="For You"
      description="A few saves worth another look today."
    >
      {isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-48 w-full rounded-2xl" />
          ))}
        </div>
      ) : picks.length ? (
        <div className="flex flex-col gap-3">
          {picks.map((pick) => (
            <PickCard
              key={pick.id}
              pick={pick}
              mutations={mutations}
              onDismiss={dismiss}
            />
          ))}
        </div>
      ) : hasCandidates ? (
        // Everything eligible was dismissed or opened. Different situation from
        // an empty library, and much the more common one.
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckCheck />
            </EmptyMedia>
            <EmptyTitle>That's today's set</EmptyTitle>
            <EmptyDescription>
              Come back tomorrow for a fresh few, or browse the whole library.
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" asChild>
            <Link to="/">Go to library</Link>
          </Button>
        </Empty>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Sparkles />
            </EmptyMedia>
            <EmptyTitle>Nothing to resurface yet</EmptyTitle>
            <EmptyDescription>
              Picks are drawn from saves you haven't opened, once they've had a
              couple of weeks to settle. Save a few things and check back.
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" asChild>
            <Link to="/welcome">Set up capture</Link>
          </Button>
        </Empty>
      )}
    </BrowsePage>
  );
}
