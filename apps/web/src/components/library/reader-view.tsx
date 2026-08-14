import { FavoriteButton } from "@/components/library/save-card";
import { SaveStatusMenu } from "@/components/library/save-status-menu";
import { TagPicker } from "@/components/tags/tag-picker";
import { useTheme } from "@/components/theme-provider";
import { ExportMenu } from "@/components/library/export-menu";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SaveMutations } from "@/hooks/use-save-mutations";
import type { TagMutations } from "@/hooks/use-tag-mutations";
import { READER_SIZES, useReaderSize } from "@/lib/reader-size";
import { SOURCE_META } from "@/lib/source";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Download,
  ExternalLink,
  FileQuestion,
  Hash,
  Moon,
  Sun,
} from "lucide-react";
import type { SaveListItem } from "server";

function ReaderBody({ text, title }: { text: string; title: string }) {
  const blocks = text.split("\n\n");

  const first = /^#{1,6}\s+(.*)$/.exec(blocks[0] ?? "");
  if (first?.[1]?.trim().toLowerCase() === title.trim().toLowerCase()) {
    blocks.shift();
  }

  return (
    <div className="typeset typeset-reader">
      {blocks.map((block, index) => {
        const key = `${index}-${block.slice(0, 24)}`;
        const heading = /^(#{1,6})\s+(.*)$/.exec(block);

        if (heading) {
          const level = Math.min(heading[1]!.length + 1, 6);
          const Tag = `h${level}` as "h2";
          return <Tag key={key}>{heading[2]}</Tag>;
        }
        if (block.startsWith("- ")) {
          return (
            <ul key={key}>
              <li>{block.slice(2)}</li>
            </ul>
          );
        }
        if (block.startsWith("> ")) {
          return <blockquote key={key}>{block.slice(2)}</blockquote>;
        }
        return <p key={key}>{block}</p>;
      })}
    </div>
  );
}

export function ReaderView({
  save,
  mutations,
  tagMutations,
}: {
  save: SaveListItem;
  mutations: SaveMutations;
  tagMutations: TagMutations;
}) {
  const [size, setSize] = useReaderSize();
  const { theme, setTheme } = useTheme();
  const isDark = theme !== "light";

  const content = useQuery(
    orpc.save.content.queryOptions({ input: { id: save.id } }),
  );

  const { label, icon: SourceIcon } = SOURCE_META[save.sourceType];

  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-8">
      <div className="flex flex-wrap items-center gap-2">
        <FavoriteButton save={save} mutations={mutations} />
        <SaveStatusMenu save={save} mutations={mutations} />
        <TagPicker
          saveIds={[save.id]}
          assignedTagIds={save.tags.map((tag) => tag.id)}
          mutations={tagMutations}
        >
          <Button variant="ghost" size="sm">
            <Hash data-icon="inline-start" />
            Tag
          </Button>
        </TagPicker>

        <Button variant="ghost" size="sm" asChild>
          <a href={save.canonicalUrl} target="_blank" rel="noreferrer">
            <ExternalLink data-icon="inline-start" />
            Source
          </a>
        </Button>

        <ExportMenu saveIds={[save.id]} includeArchived align="start">
          <Button variant="ghost" size="sm">
            <Download data-icon="inline-start" />
            Export
          </Button>
        </ExportMenu>

        <div className="ml-auto flex items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={size}
            onValueChange={(value) => value && setSize(value as typeof size)}
          >
            {READER_SIZES.map((option) => (
              <ToggleGroupItem
                key={option.id}
                value={option.id}
                aria-label={`${option.label} text`}
              >
                {option.short}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                aria-label={isDark ? "Switch to light" : "Switch to dark"}
              >
                {isDark ? <Sun /> : <Moon />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isDark ? "Light reading" : "Dark reading"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <SourceIcon className="size-4" />
          <span>{label}</span>
          {save.author ? <span>· {save.author}</span> : null}
          <span>· {format(new Date(save.savedAt), "d MMM yyyy")}</span>
        </div>
        <h1 className="font-heading font-semibold text-3xl tracking-tight">
          {save.title}
        </h1>
        {save.summary ? (
          <p className="text-muted-foreground leading-relaxed">
            {save.summary}
          </p>
        ) : null}
      </header>

      {content.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-4 w-full" />
          ))}
        </div>
      ) : content.data?.text ? (
        <ReaderBody text={content.data.text} title={save.title} />
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileQuestion />
            </EmptyMedia>
            <EmptyTitle>No readable text for this save</EmptyTitle>
            <EmptyDescription>
              {save.sourceType === "youtube"
                ? "A video has nothing to read — open the source to watch it."
                : "The page could not be read here, often because it needs a sign-in. Open the source to read it there."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </article>
  );
}
