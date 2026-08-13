import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { queryClient } from "@/lib/orpc";
import { Loader2 } from "lucide-react";
import { SaveList } from "./save-list";
import { SavePanel } from "./save-panel";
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

      <SavePanel />
      <SaveList />
    </div>
  );
}
