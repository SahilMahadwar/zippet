import {
  ACCENTS,
  SCHEMES,
  useAppearance,
  type AccentId,
  type SchemeId,
} from "@/components/theme/appearance-provider";
import { useTheme } from "@/components/theme-provider";
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Moon, Sun } from "lucide-react";

/**
 * Appearance controls — light/dark mode, scheme, accent.
 *
 * It renders only fields; the caller owns the heading and any surrounding card.
 * The state lives in `components/theme/appearance-provider.tsx`, mounted at the
 * router root, so every choice takes effect immediately across the app.
 */
export function AppearancePanel() {
  const { theme, setTheme } = useTheme();
  const { scheme, accent, setScheme, setAccent, isLight } = useAppearance();

  // `next-themes` reports "system" until it resolves; the segmented control only
  // offers the two concrete choices, so an unresolved theme selects neither.
  const mode = theme === "dark" || theme === "light" ? theme : undefined;

  // Which half of each scheme's label/swatch pair to show.
  const palette = isLight ? "light" : "dark";

  return (
    <FieldGroup className="max-w-md">
      <Field orientation="horizontal">
        <FieldLabel>Theme</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          spacing={0}
          value={mode}
          onValueChange={(next) => next && setTheme(next)}
        >
          <ToggleGroupItem value="light" aria-label="Light">
            <Sun data-icon="inline-start" />
            Light
          </ToggleGroupItem>
          <ToggleGroupItem value="dark" aria-label="Dark">
            <Moon data-icon="inline-start" />
            Dark
          </ToggleGroupItem>
        </ToggleGroup>
      </Field>

      <Field>
        <FieldLabel>Scheme</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          value={scheme}
          onValueChange={(next) => next && setScheme(next as SchemeId)}
          className="grid w-full grid-cols-3 sm:grid-cols-5"
        >
          {SCHEMES.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              aria-label={option.label[palette]}
              // The `bg-muted` on-state is hidden by the swatch, so selection
              // needs a ring instead.
              className="h-12 flex-col items-stretch gap-0 overflow-hidden p-0 data-[state=on]:ring-2 data-[state=on]:ring-primary"
              style={{ background: option.swatch[palette] }}
            >
              <span className="mt-auto w-full truncate bg-background/80 px-1 py-0.5 text-center text-xs">
                {option.label[palette]}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>

      <Field>
        <FieldLabel>Accent</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          value={accent}
          onValueChange={(next) => next && setAccent(next as AccentId)}
          // Past the handful of options a segmented control is meant for, so
          // these are swatches on a grid — but still a ToggleGroup, to keep the
          // roving focus and single-selection semantics.
          className="grid w-full grid-cols-9"
        >
          {ACCENTS.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              aria-label={option.id}
              className="size-7 rounded-full border-0 p-0 ring-offset-2 ring-offset-background data-[state=on]:ring-2 data-[state=on]:ring-primary"
              style={{ background: option.swatch }}
            />
          ))}
        </ToggleGroup>
      </Field>
    </FieldGroup>
  );
}
