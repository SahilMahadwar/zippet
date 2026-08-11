import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SOURCE_META } from "@/lib/source";
import { formatDistanceToNow } from "date-fns";
import { CircleDashed, Download, ExternalLink, Star, Tag } from "lucide-react";
import type { Save } from "server";

const UPCOMING_ACTIONS = [
  { icon: Star, label: "Favorite" },
  { icon: Tag, label: "Tag" },
  { icon: Download, label: "Export" },
];

export function SaveCard({ save }: { save: Save }) {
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
        </div>
        <CardTitle className="truncate">{save.title}</CardTitle>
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
