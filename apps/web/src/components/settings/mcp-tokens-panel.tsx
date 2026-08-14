import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { API_URL } from "@/lib/constants";
import { client, orpc, queryClient } from "@/utils/orpc";
import { useMutation, useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Check, Copy, KeyRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Scope = "read" | "write";

const SCOPE_LABELS: Record<Scope, string> = {
  read: "Read only",
  write: "Read and write",
};

function configFor(token: string) {
  return JSON.stringify(
    {
      mcpServers: {
        moss: {
          url: `${API_URL}/api/mcp`,
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    },
    null,
    2,
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? (
        <Check data-icon="inline-start" />
      ) : (
        <Copy data-icon="inline-start" />
      )}
      {copied ? "Copied" : label}
    </Button>
  );
}

export function McpTokensPanel() {
  const tokens = useQuery(orpc.token.list.queryOptions());
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<Scope>("read");
  const [issued, setIssued] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: orpc.token.list.key() });

  const create = useMutation({
    mutationFn: () => client.token.create({ name: name.trim(), scope }),
    onSuccess: (result) => {
      setIssued(result.secret);
      setCreating(false);
      setName("");
      setScope("read");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => client.token.revoke({ id }),
    onSuccess: () => {
      toast.success("Token revoked");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const items = tokens.data?.items ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 text-muted-foreground text-sm">
        <p>
          Connect Claude, Cursor or any other MCP client to your library. A
          token acts as you, and can search, read and export. Read and write
          tokens can also tag and organize. No token can delete anything.
        </p>
      </div>

      {items.length === 0 ? (
        <Empty className="border">
          <EmptyTitle>No tokens yet</EmptyTitle>
          <EmptyDescription>
            Create one to connect an MCP client.
          </EmptyDescription>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((token) => (
              <TableRow key={token.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{token.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">
                      {token.prefix}…
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  {token.revokedAt ? (
                    <Badge variant="outline">Revoked</Badge>
                  ) : (
                    <Badge variant="secondary">
                      {SCOPE_LABELS[token.scope]}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {token.lastUsedAt
                    ? `${formatDistanceToNow(new Date(token.lastUsedAt))} ago`
                    : "Never"}
                </TableCell>
                <TableCell className="text-right">
                  {token.revokedAt ? null : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setPendingRevoke({ id: token.id, name: token.name })
                      }
                    >
                      Revoke
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <div>
        <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
          <KeyRound data-icon="inline-start" />
          Create token
        </Button>
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a token</DialogTitle>
            <DialogDescription>
              You will see the token once, right after it is created.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="token-name">Name</FieldLabel>
              <Input
                id="token-name"
                value={name}
                placeholder="Claude Desktop"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel>Access</FieldLabel>
              <ToggleGroup
                type="single"
                variant="outline"
                value={scope}
                onValueChange={(value) => value && setScope(value as Scope)}
              >
                <ToggleGroupItem value="read">Read only</ToggleGroupItem>
                <ToggleGroupItem value="write">Read and write</ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button
              disabled={!name.trim() || create.isPending}
              onClick={() => create.mutate()}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={issued !== null}
        onOpenChange={(open) => !open && setIssued(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Your token</DialogTitle>
            <DialogDescription>
              Copy it now — it is stored hashed, so it cannot be shown again.
            </DialogDescription>
          </DialogHeader>

          {/* min-w-0 at both levels: a flex item defaults to min-width:auto, so
              the wide config block would push the dialog open instead of
              scrolling inside it. */}
          <div className="flex min-w-0 flex-col gap-4">
            <Alert>
              <AlertTitle className="font-mono break-all text-sm">
                {issued}
              </AlertTitle>
              <AlertDescription>
                <CopyButton value={issued ?? ""} label="Copy token" />
              </AlertDescription>
            </Alert>

            <div className="flex min-w-0 flex-col gap-2">
              <p className="text-sm">
                Add this to your MCP client's config, then restart it.
              </p>
              <pre className="overflow-x-auto rounded-md border bg-muted p-3 text-xs">
                <code>{configFor(issued ?? "")}</code>
              </pre>
              <div>
                <CopyButton
                  value={configFor(issued ?? "")}
                  label="Copy config"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setIssued(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingRevoke !== null}
        onOpenChange={(open) => !open && setPendingRevoke(null)}
        title={`Revoke "${pendingRevoke?.name}"?`}
        description="Any client using this token stops working on its next request. This cannot be undone."
        confirmLabel="Revoke"
        onConfirm={() => {
          if (pendingRevoke) revoke.mutate(pendingRevoke.id);
          setPendingRevoke(null);
        }}
      />
    </div>
  );
}
