import type { ReactNode } from "react";

export function BrowsePage({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading font-semibold text-2xl tracking-tight">
              {title}
            </h1>
            <p className="text-muted-foreground text-sm">{description}</p>
          </div>
          {action}
        </header>
        {children}
      </div>
    </div>
  );
}
