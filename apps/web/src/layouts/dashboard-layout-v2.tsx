import { AskPanel } from "@/components/ask/ask-panel";
import { FolderTreeNav } from "@/components/folders/folder-tree-nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Archive,
  BookOpen,
  ChevronsUpDown,
  Clock,
  FolderTree,
  Hash,
  Library,
  LogOut,
  Settings,
  Sparkle,
  Sparkles,
  Star,
} from "lucide-react";
import { useEffect, useState } from "react";

const NAV_SECTIONS = [
  { to: "/", label: "Library", icon: Library, count: "library" },
  { to: "/recent", label: "Recently added", icon: Clock, count: "recent" },
  { to: "/to-read", label: "To-read queue", icon: BookOpen, count: "toRead" },
  { to: "/favorites", label: "Favorites", icon: Star, count: "favorites" },
  { to: "/collections", label: "Smart Collections", icon: Sparkles },
  { to: "/folders", label: "Folders", icon: FolderTree },
  { to: "/tags", label: "Tags", icon: Hash },
  { to: "/archive", label: "Archive", icon: Archive, count: "archived" },
] as const;

export function DashboardLayoutV2() {
  const location = useLocation();
  const counts = useQuery(orpc.save.counts.queryOptions());
  const [askOpen, setAskOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setAskOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <TooltipProvider>
      {/*
        `h-svh overflow-hidden` — not just the primitive's `min-h-svh`. The chat
        surface below is a `flex-1 min-h-0` chain ending in a scroll viewport,
        and none of that can resolve without a definite height somewhere above
        it: the list would grow instead of scroll, pushing the composer off the
        bottom and stretching the wallpaper layer. `svh` rather than `dvh` to
        match the sidebar's own `h-svh`, and so the composer stays above a
        mobile toolbar instead of under it.
      */}
      <SidebarProvider className="h-svh overflow-hidden">
        <Sidebar collapsible="icon" variant="sidebar">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem className="flex items-center gap-2">
                <SidebarMenuButton
                  asChild
                  tooltip="Moss"
                  className="group-data-[collapsible=icon]:hidden"
                >
                  <Link to="/">
                    <Sparkles className="text-primary" />
                    <span className="font-heading text-base font-semibold tracking-tight">
                      Moss
                    </span>
                  </Link>
                </SidebarMenuButton>
                <SidebarTrigger className="ml-auto" />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent>
            {/* Its own group: the one below is labelled "Library", and this is a
                daily surface rather than a slice of it. */}
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location.pathname === "/for-you"}
                      tooltip="For You"
                    >
                      <Link to="/for-you">
                        <Sparkle />
                        <span>For You</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Library</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV_SECTIONS.map((section) => {
                    if (section.to === "/folders") {
                      return <FolderTreeNav key={section.to} />;
                    }

                    const count =
                      "count" in section
                        ? counts.data?.[section.count]
                        : undefined;

                    const isActive =
                      section.to === "/"
                        ? location.pathname === "/"
                        : location.pathname === section.to ||
                          location.pathname.startsWith(`${section.to}/`);

                    return (
                      <SidebarMenuItem key={section.to}>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive}
                          tooltip={section.label}
                        >
                          <Link to={section.to}>
                            <section.icon />
                            <span>{section.label}</span>
                          </Link>
                        </SidebarMenuButton>
                        {count ? (
                          <SidebarMenuBadge className="tabular-nums">
                            {count.toLocaleString()}
                          </SidebarMenuBadge>
                        ) : null}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          {/*
            Only `NavUser` here. A plain `Button` in this footer would keep its
            full width when the sidebar collapses to the icon rail, because the
            `group-data-[collapsible=icon]` rules that shrink rows live on
            `SidebarMenuButton`, not on `Button`.
          */}
          <SidebarFooter>
            <NavUser />
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>

      <AskPanel open={askOpen} onOpenChange={setAskOpen} />
    </TooltipProvider>
  );
}

function NavUser() {
  const { data: session } = authClient.useSession();
  const navigate = useNavigate();

  const email = session?.user.email ?? "";
  const name = session?.user.name || email;
  const initials = (name.trim().charAt(0) || "?").toUpperCase();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip={email}
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarImage
                  src={`https://api.dicebear.com/9.x/glass/svg?seed=${email}`}
                  alt={name}
                />
                <AvatarFallback className="rounded-lg">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{name}</span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
            side="right"
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="font-normal">
              <div className="flex items-center gap-2">
                <Avatar className="size-8 rounded-lg">
                  <AvatarImage
                    src={`https://api.dicebear.com/9.x/glass/svg?seed=${email}`}
                    alt={name}
                  />
                  <AvatarFallback className="rounded-lg">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate text-sm">{email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings">
                <Settings />
                <span>Settings</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={async () => {
                await authClient.signOut();
                navigate({ to: "/login" });
              }}
            >
              <LogOut />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
