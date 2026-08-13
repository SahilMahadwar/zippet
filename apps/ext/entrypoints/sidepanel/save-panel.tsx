import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WEB_URL } from "@/lib/constants";
import type { SaveResult } from "@/lib/messages";
import { sendMessage } from "@/lib/messages";
import { orpc, queryClient } from "@/lib/orpc";
import { Check, ExternalLink, Loader2, Plus } from "lucide-react";
import { useState } from "react";

export function SavePanel() {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const outcome = await sendMessage<SaveResult>({ type: "save-active-tab" });
    setResult(outcome);
    setSaving(false);

    if (outcome.status === "saved") {
      void queryClient.invalidateQueries({ queryKey: orpc.save.list.key() });
    }
  };

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm">This page</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <Button onClick={save} disabled={saving} className="w-full">
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plus className="size-4" />
          )}
          Save to Moss
        </Button>

        {result ? <SaveOutcome result={result} /> : null}

        <Button variant="ghost" size="sm" asChild className="w-full">
          <a href={WEB_URL} target="_blank" rel="noreferrer noopener">
            <ExternalLink className="size-4" />
            Open library
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}

function SaveOutcome({ result }: { result: SaveResult }) {
  if (result.status === "saved" || result.status === "already-saved") {
    return (
      <p className="text-muted-foreground flex items-center gap-1.5">
        <Check className="size-4 text-emerald-600" />
        {result.status === "saved" ? "Saved" : "Already in your library"}
      </p>
    );
  }

  return (
    <p className="text-destructive">
      {result.status === "unauthenticated"
        ? "Sign in again to save."
        : result.message}
    </p>
  );
}
