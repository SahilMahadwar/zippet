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
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useId, useState } from "react";
import type { CollectionListItem } from "server";

const MAX_NAME = 80;
const MAX_DESCRIPTION = 500;

export function CollectionEditDialog({
  collection,
  onOpenChange,
  onSubmit,
}: {
  collection: CollectionListItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (changes: { name: string; description: string | null }) => void;
}) {
  const nameId = useId();
  const descriptionId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  // The dialog stays mounted between openings, so both fields need resetting
  // each time one is opened against a different collection.
  useEffect(() => {
    if (collection) {
      setName(collection.name);
      setDescription(collection.description ?? "");
    }
  }, [collection]);

  const trimmedName = name.trim();

  return (
    <Dialog open={collection !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!trimmedName) return;
            onSubmit({
              name: trimmedName,
              description: description.trim() || null,
            });
            onOpenChange(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Edit collection</DialogTitle>
            <DialogDescription>
              The saves in it stay where they are.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={nameId}>Name</FieldLabel>
              <Input
                id={nameId}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={MAX_NAME}
                autoFocus
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={descriptionId}>Description</FieldLabel>
              <Textarea
                id={descriptionId}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={MAX_DESCRIPTION}
                rows={3}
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
            <Button type="submit" disabled={!trimmedName}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
