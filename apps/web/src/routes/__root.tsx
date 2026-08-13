import { ThemeProvider } from "@/components/theme-provider";
import { AppearanceProvider } from "@/components/theme/appearance-provider";
import { Toaster } from "@/components/ui/sonner";
import { API_URL, MASTRA_API_PREFIX } from "@/lib/constants";
import { orpc } from "@/utils/orpc";
import { MastraReactProvider } from "@mastra/react";

import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import nprogress from "nprogress";
import "nprogress/nprogress.css";
import { useState } from "react";
import "../index.css";

export interface RouterAppContext {
  orpc: typeof orpc;
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        title: "Moss",
      },
      {
        name: "description",
        content: "Moss is a web application",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.ico",
      },
    ],
  }),

  component: RootComponent,
});

function RootComponent() {
  const routerState = useRouterState();

  nprogress.configure({
    showSpinner: false,
  });

  if (routerState.isLoading) {
    nprogress.start();
  } else {
    nprogress.done();
  }

  return (
    <>
      <HeadContent />
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        disableTransitionOnChange
        storageKey="moss-ui-theme"
      >
        <AppearanceProvider>
          {/* The agent is reached through the Worker's `/api/agent/*` proxy, so
              this is same-origin in production and the session cookie is the
              only credential — `credentials: include` is what carries it on the
              cross-origin hop in dev. */}
          <MastraReactProvider
            baseUrl={API_URL}
            apiPrefix={MASTRA_API_PREFIX}
            credentials="include"
          >
            <Outlet />
          </MastraReactProvider>
        </AppearanceProvider>
        <Toaster richColors />
      </ThemeProvider>
      <TanStackRouterDevtools position="bottom-left" />
      <ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
      <Scripts />
    </>
  );
}
