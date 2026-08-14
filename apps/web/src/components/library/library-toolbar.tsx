import {
  DateRangeFilter,
  type SavedRange,
} from "@/components/library/date-range-filter";
import { FilterSelect } from "@/components/library/filter-select";
import { ExportMenu } from "@/components/library/export-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { GROUP_BY_OPTIONS, type GroupBy } from "@/lib/library-grouping";
import { SOURCE_META, SOURCE_TYPES } from "@/lib/source";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  Hash,
  Layers,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { SaveStatus, SourceType } from "server";
import type { LibraryFilter } from "./library-view";

export type LibrarySort = "newest" | "oldest" | "relevance";

export type LibraryControls = {
  query: string;
  sourceTypes: SourceType[];
  tagIds: string[];
  collectionIds: string[];
  range: SavedRange;
  status?: SaveStatus;
  sort: LibrarySort;
  groupBy: GroupBy;
};

export const EMPTY_CONTROLS: LibraryControls = {
  query: "",
  sourceTypes: [],
  tagIds: [],
  collectionIds: [],
  range: {},
  sort: "newest",
  groupBy: "none",
};

const STATUS_OPTIONS: { value: SaveStatus; label: string }[] = [
  { value: "inbox", label: "Inbox" },
  { value: "to_read", label: "To read" },
  { value: "archived", label: "Archived" },
];

export function activeFilterCount(controls: LibraryControls) {
  return (
    controls.sourceTypes.length +
    controls.tagIds.length +
    controls.collectionIds.length +
    (controls.range.after === undefined && controls.range.before === undefined
      ? 0
      : 1) +
    (controls.status ? 1 : 0) +
    (controls.query.trim() ? 1 : 0)
  );
}

export function LibraryToolbar({
  controls,
  onControlsChange,
  onClear,
  showStatusFilter,
  searching,
  exportFilter,
}: {
  controls: LibraryControls;
  exportFilter: LibraryFilter;
  onControlsChange: (next: LibraryControls) => void;
  onClear: () => void;
  showStatusFilter: boolean;
  searching: boolean;
}) {
  const set = <Key extends keyof LibraryControls>(
    key: Key,
    value: LibraryControls[Key],
  ) => onControlsChange({ ...controls, [key]: value });

  const tags = useQuery(orpc.tag.list.queryOptions({ input: {} }));
  const collections = useQuery(
    orpc.collection.list.queryOptions({ input: {} }),
  );

  const activeCount = activeFilterCount(controls);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={controls.query}
            onChange={(event) => set("query", event.target.value)}
            placeholder="Search by meaning, not just words"
            className="pl-9"
            aria-label="Search saves"
          />
        </div>

        <Select
          value={controls.groupBy}
          onValueChange={(value) => set("groupBy", value as GroupBy)}
        >
          <SelectTrigger className="w-36" aria-label="Group saves">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {GROUP_BY_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <Select
          value={controls.sort}
          onValueChange={(value) => set("sort", value as LibrarySort)}
        >
          <SelectTrigger className="w-40" aria-label="Sort saves">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {searching ? (
                <SelectItem value="relevance">Most relevant</SelectItem>
              ) : null}
              <SelectItem value="newest">Recently added</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect
          label="Tags"
          icon={Hash}
          options={(tags.data?.items ?? []).map((tag) => ({
            value: tag.id,
            label: tag.name,
            count: tag.count,
          }))}
          selected={controls.tagIds}
          onSelectedChange={(value) => set("tagIds", value)}
          emptyText="No tags yet."
        />

        <FilterSelect
          label="Collections"
          icon={Sparkles}
          options={(collections.data?.items ?? []).map((item) => ({
            value: item.id,
            label: item.name,
            count: item.count,
          }))}
          selected={controls.collectionIds}
          onSelectedChange={(value) => set("collectionIds", value)}
          emptyText="No collections yet."
        />

        {showStatusFilter ? (
          <FilterSelect
            label="Status"
            icon={Layers}
            options={STATUS_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
            selected={controls.status ? [controls.status] : []}
            onSelectedChange={(value) =>
              set("status", (value.at(-1) as SaveStatus) ?? undefined)
            }
            emptyText="No statuses."
          />
        ) : null}

        <DateRangeFilter
          value={controls.range}
          onValueChange={(value) => set("range", value)}
        />

        {activeCount ? (
          <>
            <Badge variant="secondary">
              {activeCount} {activeCount === 1 ? "filter" : "filters"}
            </Badge>
            <Button variant="ghost" size="sm" onClick={onClear}>
              <X data-icon="inline-start" />
              Clear
            </Button>
          </>
        ) : null}

        <ExportMenu
          filter={exportFilter}
          note={
            searching
              ? "A search shows a ranked page rather than a whole set, so this exports the filters without the search text."
              : undefined
          }
        >
          <Button variant="ghost" size="sm" className="ml-auto">
            <Download data-icon="inline-start" />
            Export
          </Button>
        </ExportMenu>
      </div>

      <ToggleGroup
        type="multiple"
        variant="outline"
        size="sm"
        value={controls.sourceTypes}
        onValueChange={(value) => set("sourceTypes", value as SourceType[])}
        className="flex-wrap"
      >
        {SOURCE_TYPES.map((type) => {
          const { label, icon: Icon } = SOURCE_META[type];
          return (
            <ToggleGroupItem key={type} value={type} aria-label={label}>
              <Icon data-icon="inline-start" />
              {label}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </div>
  );
}
