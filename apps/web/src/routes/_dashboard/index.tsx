import { AppearancePanel } from "@/components/settings/appearance-panel";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Clock, Users } from "lucide-react";

export const Route = createFileRoute("/_dashboard/")({
  component: DashboardPage,
});

/** Placeholders until there is something real to put here. */
const STATS = [
  { label: "Active", value: "—", hint: "nothing wired up yet", icon: Activity },
  { label: "Members", value: "—", hint: "nothing wired up yet", icon: Users },
  { label: "Last run", value: "—", hint: "nothing wired up yet", icon: Clock },
];

function DashboardPage() {
  const { data: session } = authClient.useSession();
  const name = session?.user.name?.split(" ")[0];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
        <header>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {name ? `Welcome back, ${name}` : "Dashboard"}
          </h1>
          <p className="text-muted-foreground text-sm">
            A placeholder page — the shell is real, the numbers are not.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          {STATS.map((stat) => (
            <Card key={stat.label} size="sm">
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <stat.icon className="size-4" />
                  {stat.label}
                </CardDescription>
                <CardTitle className="text-2xl">{stat.value}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-xs">{stat.hint}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/*
          The appearance controls used to live at `/settings`, which is gone.
          They stay reachable here so the scheme and accent palettes in
          `index.css` remain switchable.
        */}
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Mode, scheme and accent. Stored in this browser only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AppearancePanel />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
