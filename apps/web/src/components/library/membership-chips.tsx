import { Badge } from "@/components/ui/badge";
import { Link } from "@tanstack/react-router";
import { Hash, Sparkles } from "lucide-react";
import type { SaveListItem } from "server";

export function MembershipChips({ save }: { save: SaveListItem }) {
  const empty = !save.tags.length && !save.collections.length;

  return (
    <div className="flex min-h-6 flex-wrap items-center gap-1.5">
      {save.tags.map((tag) => (
        <Badge
          key={tag.id}
          // Generated tags read lighter than the ones somebody typed, so a
          // glance says which of them the library chose for itself.
          variant={tag.source === "auto" ? "outline" : "secondary"}
          asChild
        >
          <Link
            to="/tags/$tagId"
            params={{ tagId: tag.id }}
            aria-label={
              tag.source === "auto"
                ? `${tag.name} — added automatically`
                : tag.name
            }
          >
            <Hash />
            <span className="max-w-40 truncate">{tag.name}</span>
          </Link>
        </Badge>
      ))}

      {save.collections.map((collection) => (
        <Badge key={collection.id} variant="outline" asChild>
          <Link
            to="/collections/$collectionId"
            params={{ collectionId: collection.id }}
          >
            <Sparkles />
            <span className="max-w-40 truncate">{collection.name}</span>
          </Link>
        </Badge>
      ))}

      {empty ? (
        <Badge variant="ghost" className="text-muted-foreground">
          No tags yet
        </Badge>
      ) : null}
    </div>
  );
}
