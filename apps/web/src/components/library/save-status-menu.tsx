import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SaveMutations } from "@/hooks/use-save-mutations";
import { Archive, ArchiveRestore, BookOpen, Check, Inbox } from "lucide-react";
import type { Save } from "server";

export function SaveStatusMenu({
  save,
  mutations,
}: {
  save: Save;
  mutations: SaveMutations;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Change status">
          {save.status === "archived" ? <Archive /> : <BookOpen />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          {save.status === "to_read" ? (
            <DropdownMenuItem
              onSelect={() => mutations.setStatus(save, "inbox")}
            >
              <Check />
              Mark as read
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onSelect={() => mutations.setStatus(save, "to_read")}
            >
              <BookOpen />
              Add to to-read
            </DropdownMenuItem>
          )}

          {save.status === "archived" ? (
            <DropdownMenuItem
              onSelect={() => mutations.setStatus(save, "inbox")}
            >
              <ArchiveRestore />
              Unarchive
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onSelect={() => mutations.setStatus(save, "archived")}
            >
              <Archive />
              Archive
            </DropdownMenuItem>
          )}

          {save.status !== "inbox" && save.status !== "to_read" ? null : (
            <DropdownMenuItem
              disabled={save.status === "inbox"}
              onSelect={() => mutations.setStatus(save, "inbox")}
            >
              <Inbox />
              Move to inbox
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
