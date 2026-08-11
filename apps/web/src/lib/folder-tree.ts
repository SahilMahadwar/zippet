import type { FolderListItem } from "server";

export type FolderNode = FolderListItem & { children: FolderNode[] };

export function buildFolderTree(items: FolderListItem[]): FolderNode[] {
  const nodes = new Map<string, FolderNode>(
    items.map((item) => [item.id, { ...item, children: [] }]),
  );

  const roots: FolderNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  const sortByName = (group: FolderNode[]) => {
    group.sort((a, b) => a.name.localeCompare(b.name));
    for (const node of group) sortByName(node.children);
  };
  sortByName(roots);

  return roots;
}

export function flattenFolderTree(
  nodes: FolderNode[],
  depth = 0,
): { node: FolderNode; depth: number }[] {
  return nodes.flatMap((node) => [
    { node, depth },
    ...flattenFolderTree(node.children, depth + 1),
  ]);
}

export function descendantIds(
  items: FolderListItem[],
  id: string,
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const item of items) {
    if (!item.parentId) continue;
    const siblings = childrenByParent.get(item.parentId);
    if (siblings) siblings.push(item.id);
    else childrenByParent.set(item.parentId, [item.id]);
  }

  const found = new Set<string>();
  const queue = [id];
  while (queue.length) {
    for (const child of childrenByParent.get(queue.pop()!) ?? []) {
      if (found.has(child)) continue;
      found.add(child);
      queue.push(child);
    }
  }

  return found;
}
