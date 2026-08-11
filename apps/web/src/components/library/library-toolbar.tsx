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
import { SOURCE_META, SOURCE_TYPES } from "@/lib/source";
import { Search } from "lucide-react";
import type { SourceType } from "server";

export type LibrarySort = "newest" | "oldest";

export function LibraryToolbar({
  query,
  onQueryChange,
  sourceTypes,
  onSourceTypesChange,
  sort,
  onSortChange,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  sourceTypes: SourceType[];
  onSourceTypesChange: (value: SourceType[]) => void;
  sort: LibrarySort;
  onSortChange: (value: LibrarySort) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search titles, authors and summaries"
            className="pl-9"
            aria-label="Search saves"
          />
        </div>

        <Select
          value={sort}
          onValueChange={(value) => onSortChange(value as LibrarySort)}
        >
          <SelectTrigger className="w-40" aria-label="Sort saves">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="newest">Recently added</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <ToggleGroup
        type="multiple"
        variant="outline"
        size="sm"
        value={sourceTypes}
        onValueChange={(value) => onSourceTypesChange(value as SourceType[])}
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
