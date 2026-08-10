import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { orpc, queryClient } from "@/lib/orpc";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { SignIn } from "./sign-in";

export default function App() {
  const { data: session, isPending, refetch } = authClient.useSession();

  if (isPending) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
      </div>
    );
  }

  if (!session?.user) {
    // The session query is the only thing that needs refreshing — everything
    // else in the panel is gated behind it.
    return <SignIn onSignedIn={() => void refetch()} />;
  }

  const signOut = async () => {
    await authClient.signOut();
    queryClient.clear();
    await refetch();
  };

  return (
    <div className="flex h-screen flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{session.user.name}</p>
          <p className="text-muted-foreground truncate text-xs">
            {session.user.email}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={signOut}>
          Sign out
        </Button>
      </div>

      <PrivateData />
    </div>
  );
}

/**
 * Round-trips a `protectedProcedure` through oRPC. If this renders, the session
 * cookie survived the cross-site hop from `chrome-extension://` to the API —
 * which is the whole point of the SameSite=None change on the server.
 */
function PrivateData() {
  const { data, error, isPending } = useQuery(
    orpc.privateData.queryOptions(),
  );

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm">API</CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        {isPending && (
          <Loader2 className="text-muted-foreground size-4 animate-spin" />
        )}
        {error && <p className="text-destructive">{error.message}</p>}
        {data && <p className="text-muted-foreground">{data.message}</p>}
      </CardContent>
    </Card>
  );
}
