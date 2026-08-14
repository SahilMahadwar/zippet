import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { downloadFile } from "@/lib/download";
import {
  APP_FORMATS,
  FILE_FORMATS,
  type ExportFormat,
} from "@/lib/export-formats";
import { client } from "@/utils/orpc";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { LibraryFilter } from "./library-view";

type ExportScope = {
  saveIds?: string[];
  filter?: LibraryFilter;
  includeArchived?: boolean;
};

export function useExport(scope: ExportScope) {
  const [running, setRunning] = useState(false);

  const run = async (format: ExportFormat) => {
    setRunning(true);
    const toastId = toast.loading("Building your export…");

    try {
      const artifact = await client.export.create({
        ...scope.filter,
        includeArchived: scope.includeArchived ?? false,
        saveIds: scope.saveIds,
        format,
      });

      await downloadFile(artifact.url, artifact.filename);

      toast.success(
        `Exported ${artifact.saveCount.toLocaleString()} ${
          artifact.saveCount === 1 ? "save" : "saves"
        }`,
        {
          id: toastId,
          description: artifact.truncated
            ? "Your library is larger than one export can hold, so this covers the most recent saves."
            : undefined,
        },
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Export failed",
        { id: toastId },
      );
    } finally {
      setRunning(false);
    }
  };

  return { run, running };
}

export function ExportMenu({
  children,
  align = "end",
  note,
  ...scope
}: ExportScope & {
  children: ReactNode;
  align?: "start" | "end";
  // Says what the export will actually cover when that differs from what the
  // user is looking at.
  note?: string;
}) {
  const { run, running } = useExport(scope);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={running}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Download a file</DropdownMenuLabel>
          {FILE_FORMATS.map((format) => (
            <DropdownMenuItem key={format.id} onSelect={() => run(format.id)}>
              <div className="flex flex-col">
                <span>{format.label}</span>
                <span className="text-muted-foreground text-xs">
                  {format.hint}
                </span>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuLabel>Import into an app</DropdownMenuLabel>
          {APP_FORMATS.map((format) => (
            <DropdownMenuItem key={format.id} onSelect={() => run(format.id)}>
              <div className="flex flex-col">
                <span>{format.label}</span>
                <span className="text-muted-foreground text-xs">
                  {format.hint}
                </span>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>

        {note ? (
          <>
            <DropdownMenuSeparator />
            <p className="px-2 py-1.5 text-muted-foreground text-xs">{note}</p>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
