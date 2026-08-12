import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Sparkles } from "lucide-react";
import type { CollectionListItem } from "server";

export function CollectionMergeDialog({
  source,
  collections,
  onOpenChange,
  onSelect,
}: {
  source: CollectionListItem | null;
  collections: CollectionListItem[];
  onOpenChange: (open: boolean) => void;
  onSelect: (targetId: string) => void;
}) {
  const options = collections.filter(
    (collection) => collection.id !== source?.id,
  );

  return (
    <CommandDialog
      open={source !== null}
      onOpenChange={onOpenChange}
      title={source ? `Merge “${source.name}” into` : "Merge collection"}
      description="Its saves move across; the collection itself goes away."
    >
      <CommandInput placeholder="Merge into which collection?" />
      <CommandList>
        <CommandEmpty>No other collections to merge into.</CommandEmpty>
        <CommandGroup heading="Collections">
          {options.map((collection) => (
            <CommandItem
              key={collection.id}
              // The id keeps two collections of the same name distinct while
              // still matching on what the user types.
              value={`${collection.name} ${collection.id}`}
              onSelect={() => onSelect(collection.id)}
            >
              <Sparkles />
              <span className="truncate">{collection.name}</span>
              <span className="ml-auto text-muted-foreground text-sm tabular-nums">
                {collection.count.toLocaleString()}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
