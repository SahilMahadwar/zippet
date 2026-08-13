import { FolderPicker } from "@/components/folders/folder-picker";
import { MembershipChips } from "@/components/library/membership-chips";
import { SaveStatusMenu } from "@/components/library/save-status-menu";
import { TagPicker } from "@/components/tags/tag-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SaveMutations } from "@/hooks/use-save-mutations";
import type { TagMutations } from "@/hooks/use-tag-mutations";
import { SOURCE_META } from "@/lib/source";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import {
  Archive,
  BookOpen,
  CircleDashed,
  Download,
  ExternalLink,
  FolderInput,
  Star,
  Tag,
} from "lucide-react";
import { memo } from "react";
import type { FolderListItem, Save, SaveListItem } from "server";

export const SaveCard = memo(function SaveCard({
  save,
  mutations,
  tagMutations,
  folders,
  selected,
  onSelect,
  onOpenDetail,
}: {
  save: SaveListItem;
  mutations: SaveMutations;
  tagMutations: TagMutations;
  folders: FolderListItem[];
  selected: boolean;
  onSelect: (id: string, extendRange: boolean) => void;
  onOpenDetail: (save: SaveListItem) => void;
}) {
  const source = SOURCE_META[save.sourceType];
  const SourceIcon = source.icon;
  const isEnriched = save.enrichmentStatus === "ready" && save.summary;

  return (
    <Card
      size="sm"
      className={cn("gap-3", selected && "border-primary bg-primary/5")}
      onMouseDownCapture={(event) => {
        if (event.shiftKey) event.preventDefault();
      }}
      onClickCapture={(event) => {
        if (!event.shiftKey && !event.metaKey && !event.ctrlKey) return;

        if ((event.target as HTMLElement).closest("a")) return;
        event.preventDefault();
        event.stopPropagation();
        onSelect(save.id, event.shiftKey);
      }}
    >
      <CardHeader>
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <Checkbox
            checked={selected}
            aria-label={selected ? "Deselect save" : "Select save"}
            onClick={(event) => onSelect(save.id, event.shiftKey)}
          />
          <Badge variant="outline">
            <SourceIcon />
            {source.label}
          </Badge>
          {save.author ? <span className="truncate">{save.author}</span> : null}
          <span aria-hidden>·</span>
          <time
            dateTime={save.savedAt.toString()}
            className="whitespace-nowrap"
          >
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

        <MembershipChips save={save} />

        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" asChild>
            <Link to="/read/$saveId" params={{ saveId: save.id }}>
              <BookOpen data-icon="inline-start" />
              Read
            </Link>
          </Button>

          <Button variant="ghost" size="icon-sm" aria-label="Open source" asChild>
            <a href={save.url} target="_blank" rel="noreferrer noopener">
              <ExternalLink />
            </a>
          </Button>

          <FavoriteButton save={save} mutations={mutations} />
          <SaveStatusMenu save={save} mutations={mutations} />

          <TagPicker
            saveIds={[save.id]}
            assignedTagIds={save.tags.map((tag) => tag.id)}
            mutations={tagMutations}
          >
            <Button variant="ghost" size="icon-sm" aria-label="Tag">
              <Tag />
            </Button>
          </TagPicker>

          <FolderPicker
            folders={folders}
            includeNone
            onSelect={(folderId) => mutations.moveToFolder(save, folderId)}
          >
            <Button variant="ghost" size="icon-sm" aria-label="Move to folder">
              <FolderInput />
            </Button>
          </FolderPicker>

          <Tooltip>
            {/* Disabled buttons fire no pointer events, hence the wrapper. */}
            <TooltipTrigger asChild>
              <span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled
                  aria-label="Export"
                >
                  <Download />
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>Export</TooltipContent>
          </Tooltip>
        </div>
      </CardContent>
    </Card>
  );
});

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
