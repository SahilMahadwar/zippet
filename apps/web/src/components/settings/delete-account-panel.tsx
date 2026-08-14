import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

const CONFIRM_WORD = "delete";

export function DeleteAccountPanel() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [running, setRunning] = useState(false);

  const remove = async () => {
    setRunning(true);
    const { error } = await authClient.deleteUser({
      password: password || undefined,
    });
    setRunning(false);

    if (error) {
      toast.error(error.message ?? "Could not delete the account");
      return;
    }

    toast.success("Your account and everything in it is gone");
    navigate({ to: "/login" });
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Deleting your account removes your saves, summaries, tags, collections,
        folders, tokens and search index, along with any exports still held.
        None of it can be recovered. Export your library first if you want a
        copy.
      </p>

      <div>
        <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
          Delete account
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              This deletes everything, permanently, and cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="delete-password">Password</FieldLabel>
              <Input
                id="delete-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <FieldDescription>
                Leave blank if you signed in with Google.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="delete-confirm">
                Type {CONFIRM_WORD} to confirm
              </FieldLabel>
              <Input
                id="delete-confirm"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={confirmation.trim() !== CONFIRM_WORD || running}
              onClick={remove}
            >
              Delete everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
