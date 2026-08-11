import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { TagMutations } from "@/hooks/use-tag-mutations";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Hash, Plus } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

const SEARCH_DEBOUNCE_MS = 200;

export function TagPicker({
  saveIds,
  assignedTagIds,
  mutations,
  children,
}: {
  saveIds: string[];

  assignedTagIds?: readonly string[];
  mutations: TagMutations;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedQuery(query),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [query]);

  const tags = useQuery(
    orpc.tag.list.queryOptions({ input: { q: debouncedQuery || undefined } }),
  );

  const items = tags.data?.items ?? [];
  const typed = query.trim();
  const canCreate =
    typed.length > 0 &&
    !items.some((tag) => tag.name.toLowerCase() === typed.toLowerCase());

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        {/* Filtering happens on the server, so cmdk must not filter again. */}
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Find or create a tag"
          />
          <CommandList>
            <CommandEmpty>No tags found.</CommandEmpty>
            {items.length > 0 ? (
              <CommandGroup heading="Tags">
                {items.map((tag) => {
                  const assigned = assignedTagIds?.includes(tag.id) ?? false;
                  return (
                    <CommandItem
                      key={tag.id}
                      value={tag.id}
                      data-checked={assigned}
                      onSelect={() =>
                        assigned
                          ? mutations.removeTag(saveIds, tag.id)
                          : mutations.addTag(saveIds, { id: tag.id })
                      }
                    >
                      <Hash />
                      <span className="truncate">{tag.name}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}

            {canCreate ? (
              <CommandGroup>
                <CommandItem
                  value={`create ${typed}`}
                  onSelect={() => {
                    mutations.addTag(saveIds, { name: typed });
                    setQuery("");
                  }}
                >
                  <Plus />
                  <span className="truncate">Create “{typed}”</span>
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
