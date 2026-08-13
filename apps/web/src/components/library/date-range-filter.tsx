import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { CalendarDays } from "lucide-react";
import type { DateRange } from "react-day-picker";

export type SavedRange = { after?: number; before?: number };

function toRange(value: SavedRange): DateRange | undefined {
  if (value.after === undefined && value.before === undefined) return undefined;
  return {
    from: value.after === undefined ? undefined : new Date(value.after),
    to: value.before === undefined ? undefined : new Date(value.before),
  };
}

function endOfDay(date: Date) {
  const at = new Date(date);
  at.setHours(23, 59, 59, 999);
  return at.getTime();
}

function startOfDay(date: Date) {
  const at = new Date(date);
  at.setHours(0, 0, 0, 0);
  return at.getTime();
}

function summarize(value: SavedRange) {
  const after = value.after === undefined ? null : new Date(value.after);
  const before = value.before === undefined ? null : new Date(value.before);

  if (after && before) {
    return `${format(after, "d MMM")} – ${format(before, "d MMM")}`;
  }
  if (after) return `After ${format(after, "d MMM yyyy")}`;
  if (before) return `Before ${format(before, "d MMM yyyy")}`;
  return "Date";
}

export function DateRangeFilter({
  value,
  onValueChange,
}: {
  value: SavedRange;
  onValueChange: (value: SavedRange) => void;
}) {
  const selected = toRange(value);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label="Filter by date saved">
          <CalendarDays data-icon="inline-start" />
          {summarize(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          numberOfMonths={2}
          selected={selected}
          defaultMonth={selected?.from}
          onSelect={(range) =>
            onValueChange({
              after: range?.from ? startOfDay(range.from) : undefined,
              before: range?.to ? endOfDay(range.to) : undefined,
            })
          }
        />
      </PopoverContent>
    </Popover>
  );
}
