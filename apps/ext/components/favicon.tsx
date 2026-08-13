import { faviconUrl } from "@/lib/favicon";
import { SOURCE_META } from "@/lib/source";
import { cn } from "@/lib/utils";
import { useState } from "react";
import type { SourceType } from "server";

export function Favicon({
  url,
  sourceType,
  className,
}: {
  url: string;
  sourceType: SourceType;
  className?: string;
}) {
  const src = faviconUrl(url);
  // Keyed by src so a re-render with a different row doesn't inherit the
  // previous one's failure.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const Icon = SOURCE_META[sourceType].icon;

  const box = cn(
    "flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted ring-1 ring-foreground/10",
    className,
  );

  if (!src || failedSrc === src) {
    return (
      <span className={box}>
        <Icon className="text-muted-foreground size-3" />
      </span>
    );
  }

  return (
    <span className={box}>
      <img
        src={src}
        alt=""
        loading="lazy"
        className="size-full object-cover"
        onError={() => setFailedSrc(src)}
      />
    </span>
  );
}
