import { MembershipChips } from "@/components/library/membership-chips";
import { FavoriteButton } from "@/components/library/save-card";
import { SaveStatusMenu } from "@/components/library/save-status-menu";
import { Badge } from "@/components/ui/badge";
import { ExportMenu } from "@/components/library/export-menu";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { SaveMutations } from "@/hooks/use-save-mutations";
import { SOURCE_META } from "@/lib/source";
import { format } from "date-fns";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  CircleDashed,
  Download,
  ExternalLink,
} from "lucide-react";
import type { Save, SaveListItem } from "server";

export function SaveDetailSheet({
  save,
  mutations,
  onOpenChange,
}: {
  save: SaveListItem | null;
  mutations: SaveMutations;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={Boolean(save)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        {save ? <SaveDetail save={save} mutations={mutations} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function SaveDetail({
  save,
  mutations,
}: {
  save: SaveListItem;
  mutations: SaveMutations;
}) {
  const source = SOURCE_META[save.sourceType];
  const SourceIcon = source.icon;

  return (
    <div className="flex flex-col gap-4 p-4">
      <SheetHeader className="gap-2 p-0">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <Badge variant="outline">
            <SourceIcon />
            {source.label}
          </Badge>
          <time dateTime={save.savedAt.toString()}>
            Saved {format(new Date(save.savedAt), "d MMM yyyy")}
          </time>
        </div>
        <SheetTitle>{save.title}</SheetTitle>
        <SheetDescription className="truncate">
          {save.author ?? save.canonicalUrl}
        </SheetDescription>
      </SheetHeader>

      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" asChild>
          <Link to="/read/$saveId" params={{ saveId: save.id }}>
            <BookOpen data-icon="inline-start" />
            Read
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={save.url} target="_blank" rel="noreferrer noopener">
            <ExternalLink data-icon="inline-start" />
            Source
          </a>
        </Button>
        <FavoriteButton save={save} mutations={mutations} />
        <SaveStatusMenu save={save} mutations={mutations} />
        <ExportMenu saveIds={[save.id]} includeArchived>
          <Button variant="ghost" size="icon-sm" aria-label="Export">
            <Download />
          </Button>
        </ExportMenu>
      </div>

      {save.previewImageUrl ? (
        <img
          src={save.previewImageUrl}
          alt=""
          className="max-h-56 w-full rounded-lg object-cover"
        />
      ) : null}

      {save.enrichmentStatus === "ready" && save.summary ? (
        <p className="whitespace-pre-line text-sm">{save.summary}</p>
      ) : (
        <Badge variant="secondary" className="w-fit text-muted-foreground">
          <CircleDashed />
          {save.enrichmentStatus === "failed"
            ? "Enrichment failed"
            : "Pending enrichment"}
        </Badge>
      )}

      {save.previewText ? (
        <p className="whitespace-pre-line text-muted-foreground text-sm">
          {save.previewText}
        </p>
      ) : null}

      <MembershipChips save={save} />

      <Separator />
      <SourceFields save={save} />
    </div>
  );
}

function Fields({ rows }: { rows: [string, string | undefined][] }) {
  const present = rows.filter(([, value]) => value);
  if (!present.length) {
    return (
      <p className="text-muted-foreground text-sm">
        No source details were captured for this save.
      </p>
    );
  }

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      {present.map(([label, value]) => (
        <div key={label} className="col-span-2 grid grid-cols-subgrid">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function minutes(value: number | undefined) {
  return value === undefined ? undefined : `${value} min`;
}

function duration(seconds: number | undefined) {
  if (seconds === undefined) return undefined;
  const parts = [Math.floor(seconds / 60), seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts
    .map((part, index) => (index ? String(part).padStart(2, "0") : part))
    .join(":");
}

function count(value: number | undefined) {
  return value === undefined ? undefined : value.toLocaleString();
}

function SourceFields({ save }: { save: Save }) {
  const data = save.sourceData;
  if (!data) return <Fields rows={[]} />;

  switch (data.sourceType) {
    case "linkedin":
      return (
        <div className="flex flex-col gap-2">
          <Fields
            rows={[
              ["Reactions", count(data.reactions)],
              ["Comments", count(data.comments)],
              ["Reposts", count(data.reposts)],
              ["Post", data.postText],
            ]}
          />

          <p className="text-muted-foreground text-xs">
            Engagement as of {format(new Date(save.savedAt), "d MMM yyyy")}.
          </p>
        </div>
      );
    case "x":
      return (
        <Fields
          rows={[
            ["Handle", data.handle],
            ["Thread", data.threadText],
          ]}
        />
      );
    case "youtube":
      return (
        <Fields
          rows={[
            ["Channel", data.channel],
            ["Duration", duration(data.durationSeconds)],
          ]}
        />
      );
    case "reddit":
      return (
        <Fields
          rows={[
            ["Subreddit", data.subreddit ? `r/${data.subreddit}` : undefined],
            ["Body", data.body],
          ]}
        />
      );
    case "github":
      return (
        <Fields
          rows={[
            ["Repo", data.repo],
            ["Description", data.description],
            ["Language", data.language],
            ["Stars", count(data.stars)],
          ]}
        />
      );
    case "article":
      return (
        <Fields
          rows={[
            ["Publication", data.publication],
            ["Reading time", minutes(data.readingTimeMinutes)],
          ]}
        />
      );
  }
}
