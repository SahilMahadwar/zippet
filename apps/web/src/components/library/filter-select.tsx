import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import { Check, type LucideIcon } from "lucide-react";

export type FilterOption = { value: string; label: string; count?: number };

export function FilterSelect({
  label,
  icon: Icon,
  options,
  selected,
  onSelectedChange,
  emptyText,
}: {
  label: string;
  icon: LucideIcon;
  options: FilterOption[];
  selected: string[];
  onSelectedChange: (value: string[]) => void;
  emptyText: string;
}) {
  const toggle = (value: string) => {
    onSelectedChange(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value],
    );
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={`Filter by ${label.toLowerCase()}`}
        >
          <Icon data-icon="inline-start" />
          {label}
          {selected.length ? (
            <Badge variant="secondary" data-icon="inline-end">
              {selected.length}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder={`Search ${label.toLowerCase()}…`} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = selected.includes(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    onSelect={() => toggle(option.value)}
                  >
                    <Check
                      className={cn(!isSelected && "opacity-0")}
                      data-icon="inline-start"
                    />
                    <span className="truncate">{option.label}</span>
                    {option.count === undefined ? null : (
                      <span className="ml-auto text-muted-foreground text-xs tabular-nums">
                        {option.count}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
