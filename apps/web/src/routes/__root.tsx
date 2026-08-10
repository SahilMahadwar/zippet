import { ThemeProvider } from "@/components/theme-provider";
import { AppearanceProvider } from "@/components/theme/appearance-provider";
import { Toaster } from "@/components/ui/sonner";
import { orpc } from "@/utils/orpc";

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
          <Outlet />
        </AppearanceProvider>
        <Toaster richColors />
      </ThemeProvider>
      <TanStackRouterDevtools position="bottom-left" />
      <ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
      <Scripts />
    </>
  );
}
