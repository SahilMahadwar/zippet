import {
  FileText,
  Github,
  Linkedin,
  MessagesSquare,
  Twitter,
  Youtube,
} from "lucide-react";
import type { SourceType } from "server";

export const SOURCE_META: Record<
  SourceType,
  { label: string; icon: typeof FileText }
> = {
  linkedin: { label: "LinkedIn", icon: Linkedin },
  x: { label: "X", icon: Twitter },
  youtube: { label: "YouTube", icon: Youtube },
  reddit: { label: "Reddit", icon: MessagesSquare },
  github: { label: "GitHub", icon: Github },
  article: { label: "Article", icon: FileText },
};

export const SOURCE_TYPES = Object.keys(SOURCE_META) as SourceType[];
