import { useTheme } from "@/components/theme-provider";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Look-and-feel settings: scheme and accent colour.
 *
 * Both are pure presentation, so the state lives in the browser only — there is
 * no user-settings table yet.
 *
 * They reach the DOM as `data-` attributes on `<html>` that `index.css` keys
 * off, rather than as React props. That element is the one next-themes puts
 * `.dark` on, which is how a single scheme id resolves to a light or a dark
 * palette without needing a second setting.
 *
 * Note the pre-paint script in `index.html`, which applies the two attributes
 * before React mounts — it has to be kept in step with the keys and defaults
 * below or a reload flashes the default palette.
 *
 * (This file once also owned a chat wallpaper — image, veil and blur. That half
 * lives on only in `archive/components/chat/appearance-provider.tsx`.)
 */

/** `default` is the base `:root` / `.dark` pair — it has no attribute. */
export type SchemeId = "default" | "warm" | "slate" | "carbon" | "midnight";

export type Scheme = {
  id: SchemeId;
  /**
   * What the scheme is called per mode. A scheme is one temperature choice, but
   * "carbon" and "midnight" only describe the dark half — the light palettes get
   * their own names rather than a second setting to keep track of.
   */
  label: { light: string; dark: string };
  /** The scheme's `--background` per mode, for the settings preview swatch. */
  swatch: { light: string; dark: string };
};

export const SCHEMES: Scheme[] = [
  {
    id: "default",
    label: { light: "default", dark: "default" },
    swatch: { light: "oklch(1 0 0)", dark: "oklch(0.148 0.004 228.8)" },
  },
  {
    id: "warm",
    label: { light: "linen", dark: "warm" },
    swatch: {
      light: "oklch(0.986 0.002 67.8)",
      dark: "oklch(0.201 0.004 84.6)",
    },
  },
  {
    id: "slate",
    label: { light: "frost", dark: "slate" },
    swatch: {
      light: "oklch(0.986 0.002 248)",
      dark: "oklch(0.203 0.008 248.2)",
    },
  },
  {
    id: "carbon",
    label: { light: "paper", dark: "carbon" },
    swatch: { light: "oklch(0.986 0 0)", dark: "oklch(0.173 0 0)" },
  },
  {
    id: "midnight",
    label: { light: "dawn", dark: "midnight" },
    swatch: {
      light: "oklch(0.986 0.004 273)",
      dark: "oklch(0.199 0.02 275.6)",
    },
  },
];

/** `sky` is the project's configured shadcn theme, so it needs no attribute. */
export type AccentId =
  | "sky"
  | "amber"
  | "blue"
  | "cyan"
  | "emerald"
  | "fuchsia"
  | "green"
  | "indigo"
  | "lime"
  | "orange"
  | "pink"
  | "purple"
  | "red"
  | "rose"
  | "teal"
  | "violet"
  | "yellow";

export type Accent = {
  id: AccentId;
  /** The accent's dark `--sidebar-primary` — the vivid end of the pair, which
   * reads better than `--primary` as a small swatch. Used in both modes; the
   * light values differ only slightly in lightness and this is a preview. */
  swatch: string;
};

export const ACCENTS: Accent[] = [
  { id: "sky", swatch: "oklch(0.685 0.169 237.323)" },
  { id: "blue", swatch: "oklch(0.623 0.214 259.815)" },
  { id: "indigo", swatch: "oklch(0.585 0.233 277.117)" },
  { id: "violet", swatch: "oklch(0.606 0.25 292.717)" },
  { id: "purple", swatch: "oklch(0.627 0.265 303.9)" },
  { id: "fuchsia", swatch: "oklch(0.667 0.295 322.15)" },
  { id: "pink", swatch: "oklch(0.656 0.241 354.308)" },
  { id: "rose", swatch: "oklch(0.645 0.246 16.439)" },
  { id: "red", swatch: "oklch(0.637 0.237 25.331)" },
  { id: "orange", swatch: "oklch(0.705 0.213 47.604)" },
  { id: "amber", swatch: "oklch(0.769 0.188 70.08)" },
  { id: "yellow", swatch: "oklch(0.795 0.184 86.047)" },
  { id: "lime", swatch: "oklch(0.768 0.233 130.85)" },
  { id: "green", swatch: "oklch(0.723 0.219 149.579)" },
  { id: "emerald", swatch: "oklch(0.696 0.17 162.48)" },
  { id: "teal", swatch: "oklch(0.704 0.14 182.503)" },
  { id: "cyan", swatch: "oklch(0.715 0.143 215.221)" },
];

const STORAGE_KEYS = {
  scheme: "moss:scheme",
  accent: "moss:accent",
} as const;

const DEFAULTS = {
  scheme: "default" as SchemeId,
  accent: "sky" as AccentId,
};

type AppearanceValue = {
  scheme: SchemeId;
  accent: AccentId;
  setScheme: (id: SchemeId) => void;
  setAccent: (id: AccentId) => void;
  /** True once next-themes has resolved to light. Each scheme's label and
   * swatch differ per mode, so the picker reads this to show the right half. */
  isLight: boolean;
};

const AppearanceContext = createContext<AppearanceValue | null>(null);

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Quota or a privacy mode that blocks writes — the setting still applies
    // for this session, it just won't survive a reload.
  }
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  // Mounted inside `ThemeProvider` in `routes/__root.tsx`, so this resolves
  // "system" down to a concrete mode.
  const { resolvedTheme } = useTheme();

  // This is a client-only SPA (`rsc: false`), so reading storage during the
  // initial render is safe and avoids a frame of the default palette.
  const [scheme, setSchemeState] = useState<SchemeId>(
    () => (read(STORAGE_KEYS.scheme) as SchemeId | null) ?? DEFAULTS.scheme
  );
  const [accent, setAccentState] = useState<AccentId>(
    () => (read(STORAGE_KEYS.accent) as AccentId | null) ?? DEFAULTS.accent
  );

  const isLight = resolvedTheme === "light";

  useEffect(() => {
    const root = document.documentElement;
    // The defaults *are* the unqualified `:root` / `.dark` blocks, so they're
    // expressed as the absence of an attribute rather than a value of their own.
    if (scheme === DEFAULTS.scheme) delete root.dataset.scheme;
    else root.dataset.scheme = scheme;

    if (accent === DEFAULTS.accent) delete root.dataset.accent;
    else root.dataset.accent = accent;
  }, [scheme, accent]);

  const setScheme = useCallback((id: SchemeId) => {
    setSchemeState(id);
    write(STORAGE_KEYS.scheme, id);
  }, []);

  const setAccent = useCallback((id: AccentId) => {
    setAccentState(id);
    write(STORAGE_KEYS.accent, id);
  }, []);

  const value = useMemo(
    () => ({ scheme, accent, setScheme, setAccent, isLight }),
    [scheme, accent, setScheme, setAccent, isLight]
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceValue {
  const value = useContext(AppearanceContext);
  if (!value) {
    throw new Error("useAppearance must be used within an AppearanceProvider.");
  }
  return value;
}
