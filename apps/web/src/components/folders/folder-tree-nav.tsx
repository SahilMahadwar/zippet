import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { type FolderNode, buildFolderTree } from "@/lib/folder-tree";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { ChevronRight, Folder, FolderTree, Settings2 } from "lucide-react";
import { useMemo } from "react";

export function FolderTreeNav() {
  const location = useLocation();
  const folders = useQuery(orpc.folder.list.queryOptions());
  const roots = useMemo(
    () => buildFolderTree(folders.data?.items ?? []),
    [folders.data],
  );

  return (
    <Collapsible asChild defaultOpen>
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={location.pathname === "/folders"}
          tooltip="Folders"
        >
          <Link to="/folders">
            <FolderTree />
            <span>Folders</span>
          </Link>
        </SidebarMenuButton>

        <CollapsibleTrigger asChild>
          <SidebarMenuAction
            aria-label="Show folders"
            className="data-[state=open]:rotate-90"
          >
            <ChevronRight />
          </SidebarMenuAction>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <SidebarMenuSub>
            {folders.isPending ? (
              <SidebarMenuSubItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuSubItem>
            ) : roots.length === 0 ? (
              <SidebarMenuSubItem>
                <SidebarMenuSubButton asChild>
                  <Link to="/folders">
                    <Settings2 />
                    <span className="truncate">Create a folder</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ) : (
              roots.map((node) => (
                <FolderRow
                  key={node.id}
                  node={node}
                  pathname={location.pathname}
                />
              ))
            )}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

.
function FolderRow({
  node,
  pathname,
}: {
  node: FolderNode;
  pathname: string;
}) {
  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton
        asChild
        isActive={pathname === `/folders/${node.id}`}
      >
        <Link to="/folders/$folderId" params={{ folderId: node.id }}>
          <Folder />
          <span className="flex-1 truncate">{node.name}</span>
          {node.count > 0 ? (
            <span className="text-muted-foreground text-xs tabular-nums">
              {node.count.toLocaleString()}
            </span>
          ) : null}
        </Link>
      </SidebarMenuSubButton>

      {node.children.length > 0 ? (
        <SidebarMenuSub>
          {node.children.map((child) => (
            <FolderRow key={child.id} node={child} pathname={pathname} />
          ))}
        </SidebarMenuSub>
      ) : null}
    </SidebarMenuSubItem>
  );
}
