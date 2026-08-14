import { useExport } from "@/components/library/export-menu";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { APP_FORMATS, FILE_FORMATS } from "@/lib/export-formats";
import { Download } from "lucide-react";

export function LibraryExportPanel() {
  const { run, running } = useExport({ includeArchived: true });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Every save, with its summary, tags, collections and folder. Article text
        is included where you have opened it in the reader; Moss does not fetch
        pages during an export.
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {[...FILE_FORMATS, ...APP_FORMATS].map((format) => (
          <Item key={format.id} variant="outline">
            <ItemContent>
              <ItemTitle>{format.label}</ItemTitle>
              <ItemDescription>{format.hint}</ItemDescription>
            </ItemContent>
            <Button
              variant="outline"
              size="sm"
              disabled={running}
              onClick={() => run(format.id)}
            >
              <Download data-icon="inline-start" />
              Export
            </Button>
          </Item>
        ))}
      </div>
    </div>
  );
}
