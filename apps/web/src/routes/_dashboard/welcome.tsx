import { Button } from "@/components/ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { markSetupSeen, useExtensionInstalled } from "@/lib/onboarding";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { CircleCheck, Puzzle, Sparkles } from "lucide-react";

// While the setup flow is open the user is off saving something in another tab,
// so this asks the server rather than waiting for a focus event.
const FIRST_SAVE_POLL_MS = 3000;

export const Route = createFileRoute("/_dashboard/welcome")({
  component: WelcomePage,
});

function WelcomePage() {
  const navigate = useNavigate();
  const extensionInstalled = useExtensionInstalled();
  const counts = useQuery(
    orpc.save.counts.queryOptions({ refetchInterval: FIRST_SAVE_POLL_MS }),
  );

  const hasSaved = (counts.data?.all ?? 0) > 0;

  const finish = () => {
    markSetupSeen();
    void navigate({ to: "/" });
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 p-6 py-12">
        <header className="flex flex-col gap-2">
          <Sparkles className="size-8 text-primary" />
          <h1 className="font-heading font-semibold text-3xl tracking-tight">
            Welcome to Moss
          </h1>
          <p className="text-muted-foreground">
            Moss is the library for everything you meant to come back to. Two
            steps and you're capturing.
          </p>
        </header>

        <ItemGroup className="gap-3">
          <Step
            index={1}
            icon={Puzzle}
            done={extensionInstalled}
            title="Install the Moss extension"
            description="It adds a Save button to LinkedIn, X, YouTube, Reddit, GitHub and any article you're reading."
            doneLabel="Extension detected"
          />
          <Step
            index={2}
            icon={Sparkles}
            done={hasSaved}
            title="Save something"
            description="Open a page you'd want back later and hit Save to Moss. It'll appear in your library within a second."
            doneLabel="First save landed"
            pending={extensionInstalled}
          />
        </ItemGroup>

        <div className="flex items-center gap-2">
          <Button onClick={finish}>
            {hasSaved ? "Go to my library" : "Skip for now"}
          </Button>
          {hasSaved ? null : (
            <p className="text-muted-foreground text-sm">
              You can come back to this from the library's empty state.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({
  index,
  icon: Icon,
  title,
  description,
  done,
  doneLabel,
  pending,
}: {
  index: number;
  icon: LucideIcon;
  title: string;
  description: string;
  done: boolean;
  doneLabel: string;
  pending?: boolean;
}) {
  return (
    <Item variant="outline">
      <ItemMedia variant="icon">
        {done ? <CircleCheck className="text-primary" /> : <Icon />}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          {index}. {title}
        </ItemTitle>
        <ItemDescription>{done ? doneLabel : description}</ItemDescription>
      </ItemContent>
      {!done && pending ? <Spinner /> : null}
    </Item>
  );
}
