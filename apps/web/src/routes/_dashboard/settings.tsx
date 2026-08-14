import { AppearancePanel } from "@/components/settings/appearance-panel";
import { DeleteAccountPanel } from "@/components/settings/delete-account-panel";
import { LibraryExportPanel } from "@/components/settings/library-export-panel";
import { McpTokensPanel } from "@/components/settings/mcp-tokens-panel";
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
            Your library, your connections, and how Moss looks.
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

        <Card>
          <CardHeader>
            <CardTitle>Export your library</CardTitle>
            <CardDescription>
              Take everything with you, in the shape the tool you use expects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LibraryExportPanel />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>MCP access</CardTitle>
            <CardDescription>
              Let an AI client work with your library directly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <McpTokensPanel />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delete account</CardTitle>
            <CardDescription>
              Remove your account and everything in it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteAccountPanel />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
