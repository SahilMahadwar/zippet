import { ExportMenu } from "@/components/library/export-menu";
import { MembershipChips } from "@/components/library/membership-chips";
import { FavoriteButton } from "@/components/library/save-card";
import { SaveStatusMenu } from "@/components/library/save-status-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SaveMutations } from "@/hooks/use-save-mutations";
import { SOURCE_META } from "@/lib/source";
import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { BookOpen, Download, ExternalLink, Sparkles, X } from "lucide-react";
import type { ForYouPick } from "server";

/**
 * A pick, not a library row. Deliberately not `SaveCard`: that one carries a
 * selection checkbox and a detail-sheet handler, neither of which means
 * anything here, and its title opens a sheet where a pick should open the
 * reader — which is the whole point of resurfacing something.
 */
export function PickCard({
  pick,
  mutations,
  onDismiss,
}: {
  pick: ForYouPick;
  mutations: SaveMutations;
  onDismiss: (saveId: string) => void;
}) {
  const source = SOURCE_META[pick.sourceType];

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
          <Badge variant="outline">
            <source.icon />
            {source.label}
          </Badge>
          <span>·</span>
          <span>saved {formatDistanceToNow(pick.savedAt)} ago</span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="ml-auto"
                aria-label="Not now"
                onClick={() => onDismiss(pick.id)}
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Not now</TooltipContent>
          </Tooltip>
        </div>

        <CardTitle className="text-base leading-snug">
          <Link
            to="/read/$saveId"
            params={{ saveId: pick.id }}
            className="hover:underline"
          >
            {pick.title}
          </Link>
        </CardTitle>

        <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
          <Sparkles />
          {pick.reason}
        </p>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {pick.summary ? (
          <p className="line-clamp-3 text-sm">{pick.summary}</p>
        ) : pick.previewText ? (
          <p className="line-clamp-3 text-muted-foreground text-sm">
            {pick.previewText}
          </p>
        ) : null}

        <MembershipChips save={pick} />

        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" asChild>
            <Link to="/read/$saveId" params={{ saveId: pick.id }}>
              <BookOpen data-icon="inline-start" />
              Read
            </Link>
          </Button>

          <Button variant="ghost" size="icon-sm" aria-label="Open source" asChild>
            <a href={pick.url} target="_blank" rel="noreferrer noopener">
              <ExternalLink />
            </a>
          </Button>

          <FavoriteButton save={pick} mutations={mutations} />
          <SaveStatusMenu save={pick} mutations={mutations} />

          <ExportMenu saveIds={[pick.id]} includeArchived>
            <Button variant="ghost" size="icon-sm" aria-label="Export">
              <Download />
            </Button>
          </ExportMenu>
        </div>
      </CardContent>
    </Card>
  );
}
