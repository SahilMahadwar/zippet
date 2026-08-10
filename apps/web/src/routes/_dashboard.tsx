import Loader from "@/components/loader";
import { DashboardLayoutV2 } from "@/layouts/dashboard-layout-v2";
import { authClient } from "@/lib/auth-client";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard")({
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({
        to: "/login",
        throw: true,
      });
    }
    return { session };
  },

  pendingComponent: () => <Loader />,

  component: () => <DashboardLayoutV2 />,
});
