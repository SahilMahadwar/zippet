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
import { buildFolderTree, flattenFolderTree } from "@/lib/folder-tree";
import { Folder, FolderMinus } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { FolderListItem } from "server";

const INDENT_PER_LEVEL = 12;

export function FolderPicker({
  folders,
  excludeIds,
  includeNone = false,
  onSelect,
  children,
}: {
  folders: FolderListItem[];
  // Rendered disabled rather than hidden, so it's clear why the obvious target
  // can't be picked.
  excludeIds?: ReadonlySet<string>;
  includeNone?: boolean;
  onSelect: (folderId: string | null) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rows = useMemo(
    () => flattenFolderTree(buildFolderTree(folders)),
    [folders],
  );

  const choose = (folderId: string | null) => {
    onSelect(folderId);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandInput placeholder="Find a folder" />
          <CommandList>
            <CommandEmpty>No folders found.</CommandEmpty>
            <CommandGroup>
              {includeNone ? (
                <CommandItem value="no folder" onSelect={() => choose(null)}>
                  <FolderMinus />
                  No folder
                </CommandItem>
              ) : null}
              {rows.map(({ node, depth }) => (
                <CommandItem
                  key={node.id}
                  // The id keeps two folders of the same name distinct while
                  // still matching on what the user types.
                  value={`${node.name} ${node.id}`}
                  disabled={excludeIds?.has(node.id)}
                  onSelect={() => choose(node.id)}
                >
                  <span
                    className="flex min-w-0 items-center gap-2"
                    style={{ paddingInlineStart: depth * INDENT_PER_LEVEL }}
                  >
                    <Folder className="size-4 shrink-0" />
                    <span className="truncate">{node.name}</span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
