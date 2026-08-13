import { SOURCE_META } from "@/lib/source";
import type { SaveListItem } from "server";

export const GROUP_BY_OPTIONS = [
  { value: "none", label: "No grouping" },
  { value: "source", label: "Source" },
  { value: "date", label: "Date" },
  { value: "collection", label: "Collection" },
  { value: "tag", label: "Tag" },
] as const;

export type GroupBy = (typeof GROUP_BY_OPTIONS)[number]["value"];

export type LibraryRow =
  | { kind: "header"; key: string; label: string; count: number }
  | { kind: "save"; key: string; save: SaveListItem };

const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
});

function bucketsFor(save: SaveListItem, groupBy: GroupBy) {
  switch (groupBy) {
    case "source":
      return [
        { key: save.sourceType, label: SOURCE_META[save.sourceType].label },
      ];
    case "date": {
      const at = new Date(save.savedAt);
      return [
        {
          key: `${at.getFullYear()}-${at.getMonth()}`,
          label: MONTH_FORMAT.format(at),
        },
      ];
    }
    case "collection":
      return save.collections.length
        ? save.collections.map((item) => ({ key: item.id, label: item.name }))
        : [{ key: "~none", label: "No collection" }];
    case "tag":
      return save.tags.length
        ? save.tags.map((item) => ({ key: item.id, label: item.name }))
        : [{ key: "~none", label: "Untagged" }];
    default:
      return [];
  }
}

export function toRows(items: SaveListItem[], groupBy: GroupBy): LibraryRow[] {
  if (groupBy === "none") {
    return items.map((save) => ({ kind: "save", key: save.id, save }));
  }

  const groups = new Map<string, { label: string; saves: SaveListItem[] }>();

  for (const save of items) {
    for (const { key, label } of bucketsFor(save, groupBy)) {
      const group = groups.get(key);
      if (group) group.saves.push(save);
      else groups.set(key, { label, saves: [save] });
    }
  }

  const ordered = [...groups.entries()].sort(([aKey, a], [bKey, b]) => {
    const aEmpty = aKey === "~none";
    const bEmpty = bKey === "~none";
    if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
    return a.label.localeCompare(b.label);
  });

  return ordered.flatMap(([key, group]) => [
    {
      kind: "header" as const,
      key: `header:${key}`,
      label: group.label,
      count: group.saves.length,
    },
    // A save in two collections appears under each, so the key carries the
    // group as well as the save.
    ...group.saves.map((save) => ({
      kind: "save" as const,
      key: `${key}:${save.id}`,
      save,
    })),
  ]);
}
