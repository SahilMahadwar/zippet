import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WEB_URL } from "@/lib/constants";
import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

type SignInProps = {
  /** Re-reads the session; the panel swaps itself out once one exists. */
  onSignedIn: () => void;
};

/**
 * Sign-in is delegated to the web app rather than run in the panel.
 *
 * Google refuses to render its consent screen inside an extension context, and
 * a top-level redirect would navigate the panel away from itself. Opening the
 * SPA in a tab sidesteps both: the cookie Better Auth sets there is scoped to
 * the API's origin, which is exactly the cookie the panel's own requests need.
 */
export function SignIn({ onSignedIn }: SignInProps) {
  const [waitingTabId, setWaitingTabId] = useState<number>();

  // The panel can't observe the sign-in happening in another tab, so it
  // re-checks on the two moments that suggest the user came back: the tab
  // closing, and the panel regaining focus.
  useEffect(() => {
    if (waitingTabId === undefined) return;

    const onRemoved = (tabId: number) => {
      if (tabId === waitingTabId) {
        setWaitingTabId(undefined);
        onSignedIn();
      }
    };
    const onFocus = () => onSignedIn();

    browser.tabs.onRemoved.addListener(onRemoved);
    window.addEventListener("focus", onFocus);
    return () => {
      browser.tabs.onRemoved.removeListener(onRemoved);
      window.removeEventListener("focus", onFocus);
    };
  }, [waitingTabId, onSignedIn]);

  const openSignIn = async () => {
    const tab = await browser.tabs.create({ url: `${WEB_URL}/login` });
    setWaitingTabId(tab.id);
  };

  return (
    <div className="p-4">
      <Card>
        <CardHeader>
          <CardTitle>Sign in to Moss</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-muted-foreground text-sm">
            Signing in happens in the Moss app. Come back here when you're
            done — the panel picks up the session automatically.
          </p>
          <Button onClick={openSignIn}>
            <ExternalLink />
            Open Moss to sign in
          </Button>
          {waitingTabId !== undefined && (
            <Button variant="ghost" onClick={onSignedIn}>
              <Loader2 className="animate-spin" />
              I've signed in
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
