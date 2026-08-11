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
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  Archive,
  CircleDashed,
  Download,
  ExternalLink,
  Star,
  Tag,
} from "lucide-react";
import type { Save } from "server";

const UPCOMING_ACTIONS = [
  { icon: Tag, label: "Tag" },
  { icon: Download, label: "Export" },
];

export function SaveCard({
  save,
  mutations,
  onOpenDetail,
}: {
  save: Save;
  mutations: SaveMutations;
  onOpenDetail: (save: Save) => void;
}) {
  const source = SOURCE_META[save.sourceType];
  const SourceIcon = source.icon;
  const isEnriched = save.enrichmentStatus === "ready" && save.summary;

  return (
    <Card size="sm" className="gap-3">
      <CardHeader>
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <Badge variant="outline">
            <SourceIcon />
            {source.label}
          </Badge>
          {save.author ? <span className="truncate">{save.author}</span> : null}
          <span aria-hidden>·</span>
          <time dateTime={save.savedAt.toString()} className="whitespace-nowrap">
            {formatDistanceToNow(new Date(save.savedAt), { addSuffix: true })}
          </time>
          {save.status === "archived" ? (
            <Badge variant="secondary">
              <Archive />
              Archived
            </Badge>
          ) : null}
        </div>
        <CardTitle className="truncate">
          <button
            type="button"
            onClick={() => onOpenDetail(save)}
            className="text-left hover:underline"
          >
            {save.title}
          </button>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {save.previewText ? (
          <p className="line-clamp-2 text-muted-foreground text-sm">
            {save.previewText}
          </p>
        ) : null}

        {/* Always occupies a row, or the list jumps as summaries arrive. */}
        {isEnriched ? (
          <p className="line-clamp-2 text-sm">{save.summary}</p>
        ) : (
          <Badge variant="secondary" className="text-muted-foreground">
            <CircleDashed />
            {save.enrichmentStatus === "failed"
              ? "Enrichment failed"
              : "Pending enrichment"}
          </Badge>
        )}

        <div className="flex min-h-6 flex-wrap items-center gap-1.5">
          <Badge variant="ghost" className="text-muted-foreground">
            No tags yet
          </Badge>
        </div>

        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" asChild>
            <a href={save.url} target="_blank" rel="noreferrer noopener">
              <ExternalLink data-icon="inline-start" />
              Open
            </a>
          </Button>

          <FavoriteButton save={save} mutations={mutations} />
          <SaveStatusMenu save={save} mutations={mutations} />

          {UPCOMING_ACTIONS.map((action) => (
            <Tooltip key={action.label}>
              {/* Disabled buttons fire no pointer events, hence the wrapper. */}
              <TooltipTrigger asChild>
                <span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled
                    aria-label={action.label}
                  >
                    <action.icon />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>{action.label} — coming soon</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function FavoriteButton({
  save,
  mutations,
}: {
  save: Save;
  mutations: SaveMutations;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={save.isFavorite ? "Remove from favorites" : "Favorite"}
          aria-pressed={save.isFavorite}
          onClick={() => mutations.setFavorite(save, !save.isFavorite)}
        >
          <Star className={cn(save.isFavorite && "fill-current")} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {save.isFavorite ? "Remove from favorites" : "Favorite"}
      </TooltipContent>
    </Tooltip>
  );
}
