import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useEffect, useId, useState } from "react";

export function NameDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  initialValue = "",
  maxLength,
  confirmLabel,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  label: string;
  initialValue?: string;
  maxLength: number;
  confirmLabel: string;
  onSubmit: (name: string) => void;
}) {
  const inputId = useId();
  const [value, setValue] = useState(initialValue);

  // The dialog stays mounted between openings, so a rename that starts from the
  // current name needs the field reset each time it opens.
  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  const name = value.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name) return;
            onSubmit(name);
            onOpenChange(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
              <Input
                id={inputId}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                maxLength={maxLength}
                autoFocus
              />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!name}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
