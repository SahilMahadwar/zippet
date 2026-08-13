import { ChatMessage } from "@/components/chat/chat-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { settleSaves } from "@/hooks/use-save-mutations";
import { MOSS_AGENT_ID } from "@/lib/constants";
import { useChat, type MastraDBMessage } from "@mastra/react";
import { ArrowUp, Sparkles, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StickToBottom } from "use-stick-to-bottom";

const STARTERS = [
  "What have I saved about performance?",
  "Find my saves about rust and tag them systems",
  "Which of my saves have I never opened?",
];

function AskConversation({
  threadId,
  onSettled,
}: {
  threadId: string;
  onSettled: () => void;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    messages,
    sendMessage,
    isRunning,
    cancelRun,
    approveToolCall,
    declineToolCall,
  } = useChat({ agentId: MOSS_AGENT_ID, threadId });

  // The agent mutates the library through its own tools, so nothing in the
  // query cache knows a tag was added or a save deleted. Marking the lists
  // stale when a run ends is what makes the change show up behind the panel.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !isRunning) onSettled();
    wasRunning.current = isRunning;
  }, [isRunning, onSettled]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isRunning) return;
    setDraft("");
    // Deliberately not awaited: the promise settles only once the whole reply
    // has streamed, and the input should clear immediately.
    void sendMessage({ message: trimmed, threadId });
  };

  const visible = (messages as MastraDBMessage[]).filter(
    (message) => message.role === "user" || message.role === "assistant",
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <StickToBottom
        className="min-h-0 flex-1 overflow-y-auto"
        resize="smooth"
        initial="smooth"
      >
        <StickToBottom.Content className="flex flex-col gap-4 px-1">
          {visible.length === 0 ? (
            <div className="flex flex-col gap-2 py-4">
              <p className="text-muted-foreground text-sm">
                Ask about your library, or tell it what to change.
              </p>
              {STARTERS.map((starter) => (
                <Button
                  key={starter}
                  variant="outline"
                  size="sm"
                  className="justify-start"
                  onClick={() => submit(starter)}
                >
                  {starter}
                </Button>
              ))}
            </div>
          ) : (
            visible.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                onApproveTool={approveToolCall}
                onDeclineTool={declineToolCall}
              />
            ))
          )}
        </StickToBottom.Content>
      </StickToBottom>

      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit(draft);
        }}
      >
        <Input
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask your library…"
          aria-label="Ask your library"
        />
        {isRunning ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={cancelRun}
            aria-label="Stop"
          >
            <Square />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim()}
            aria-label="Send"
          >
            <ArrowUp />
          </Button>
        )}
      </form>
    </div>
  );
}

export function AskPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [threadId, setThreadId] = useState(() => crypto.randomUUID());
  useEffect(() => {
    if (open) setThreadId(crypto.randomUUID());
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(36rem,80vh)] max-w-2xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4" />
            Ask your library
          </DialogTitle>
          <DialogDescription>
            Searches by meaning and can act on what it finds.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <AskConversation
            key={threadId}
            threadId={threadId}
            onSettled={settleSaves}
          />
        ) : (
          <Spinner />
        )}
      </DialogContent>
    </Dialog>
  );
}
