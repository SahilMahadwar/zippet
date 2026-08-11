import { AppearancePanel } from "@/components/settings/appearance-panel";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
        <header className="flex flex-col gap-1">
          <h1 className="font-heading font-semibold text-2xl tracking-tight">
            Settings
          </h1>
          <p className="text-muted-foreground text-sm">
            Preferences for this browser.
          </p>
        </header>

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
