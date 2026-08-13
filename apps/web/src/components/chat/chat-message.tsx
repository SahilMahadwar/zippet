import {
  Confirmation,
  ConfirmationAccepted,
  ConfirmationAction,
  ConfirmationActions,
  ConfirmationRejected,
  ConfirmationRequest,
  ConfirmationTitle,
} from "@/components/ai-elements/confirmation";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import {
  Source,
  Sources,
  SourcesContent,
  SourcesTrigger,
} from "@/components/ai-elements/sources";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import { ChatMarkdown } from "@/components/chat/chat-markdown";
import {
  Attachment,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Message,
  MessageContent,
  MessageFooter,
} from "@/components/ui/message";
import type { MastraDBMessage } from "@mastra/react";
import type { ToolUIPart } from "ai";
import { Check, Copy, FileText, RefreshCw } from "lucide-react";
import { useState } from "react";

type ToolState = ToolUIPart["state"];

const TOOL_STATE: Record<string, ToolState> = {
  "partial-call": "input-streaming",
  call: "input-available",
  result: "output-available",
};

function toToolState(state: string): ToolState {
  return TOOL_STATE[state] ?? (state as ToolState);
}

const TASK_TOOLS = new Set([
  "task_write",
  "task_update",
  "task_complete",
  "task_check",
]);

type Block =
  | { kind: "text"; key: string; text: string }
  | { kind: "reasoning"; key: string; text: string; isStreaming: boolean }
  | {
      kind: "tool";
      key: string;
      name: string;
      state: ToolState;
      /** Present only once the call has requested a human decision. */
      approvalId?: string;
      approval?:
        | { id: string }
        | { id: string; approved: boolean; reason?: string };
      input: unknown;
      output: unknown;
      errorText?: string;
    }
  | { kind: "file"; key: string; mimeType: string; data: string };

type Source = { key: string; title: string; url?: string };

type Rendered = { blocks: Block[]; sources: Source[] };

function render(message: MastraDBMessage): Rendered {
  const result: Rendered = { blocks: [], sources: [] };

  message.content.parts.forEach((part, index) => {
    switch (part.type) {
      case "text": {
        const previous = result.blocks.at(-1);
        if (previous?.kind === "text") {
          previous.text += part.text;
          break;
        }
        result.blocks.push({
          kind: "text",
          key: `text-${index}`,
          text: part.text,
        });
        break;
      }

      case "reasoning":
        result.blocks.push({
          kind: "reasoning",
          key: `reasoning-${index}`,
          text: part.reasoning,
          // `state` is a Mastra extension on top of the v4 reasoning part.
          isStreaming: (part as { state?: string }).state === "streaming",
        });
        break;

      case "tool-invocation": {
        const { toolInvocation } = part;
        if (TASK_TOOLS.has(toolInvocation.toolName)) break;
        result.blocks.push({
          kind: "tool",
          key: toolInvocation.toolCallId ?? `tool-${index}`,
          name: part.title ?? toolInvocation.toolName,
          state: toToolState(toolInvocation.state),
          // `MastraToolApproval.approved` is optional-boolean; the Confirmation
          // union wants "absent" and "decided" as distinct shapes.
          approval: toolInvocation.approval
            ? toolInvocation.approval.approved === undefined
              ? { id: toolInvocation.approval.id }
              : {
                  id: toolInvocation.approval.id,
                  approved: toolInvocation.approval.approved,
                  reason: toolInvocation.approval.reason,
                }
            : undefined,
          approvalId: toolInvocation.toolCallId,
          input: toolInvocation.args,
          output: toolInvocation.result,
          errorText: toolInvocation.errorText,
        });
        break;
      }

      case "file":
        result.blocks.push({
          kind: "file",
          key: `file-${index}`,
          mimeType: part.mimeType,
          data: part.data,
        });
        break;

      case "source":
        result.sources.push({
          key: part.source.id ?? `source-${index}`,
          title: part.source.title ?? part.source.url,
          url: part.source.url,
        });
        break;

      case "source-document":
        result.sources.push({
          key: part.sourceId ?? `document-${index}`,
          title: part.title,
        });
        break;

      default: {
        // The accumulator also pushes a flat `source-url` shape for URL citations,
        // which the typed part union (which only models the nested `source` form)
        // doesn't cover. `step-start` and `data-*` parts stay unrendered.
        const flat = part as { type: string; url?: string; title?: string };
        if (flat.type === "source-url" && flat.url) {
          result.sources.push({
            key: `source-url-${index}`,
            title: flat.title ?? flat.url,
            url: flat.url,
          });
        }
      }
    }
  });

  return result;
}

export function hasVisibleContent(message: MastraDBMessage): boolean {
  return render(message).blocks.length > 0;
}

export function ChatMessage({
  message,
  isStreaming,
  onRegenerate,
  onApproveTool,
  onDeclineTool,
}: {
  message: MastraDBMessage;
  /** True for the turn currently being generated — drives the markdown caret. */
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onApproveTool?: (toolCallId: string) => void;
  onDeclineTool?: (toolCallId: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const { blocks, sources } = render(message);

  const text = blocks
    .filter((block) => block.kind === "text")
    .map((block) => block.text)
    .join("");

  // An assistant turn with no content yet would render as an empty row; the
  // screen's own loader covers that moment.
  if (blocks.length === 0) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard unavailable — the text is selectable, so stay quiet.
    }
  }

  if (isUser) {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble variant="default" align="end">
            {/* `text-base` overrides BubbleContent's `text-sm` so user turns match
                the 16px `--typeset-size` on the assistant side. */}
            <BubbleContent className="whitespace-pre-wrap text-base">
              {text}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  return (
    <Message align="start">
      <MessageContent>
        <Bubble variant="ghost" align="start" className="w-full">
          <BubbleContent className="flex w-full flex-col gap-4">
            {blocks.map((block) => {
              switch (block.kind) {
                case "text":
                  return (
                    <ChatMarkdown
                      key={block.key}
                      text={block.text}
                      isAnimating={isStreaming}
                    />
                  );

                case "reasoning":
                  return (
                    <Reasoning
                      key={block.key}
                      isStreaming={block.isStreaming}
                      className="mb-0"
                    >
                      <ReasoningTrigger />
                      <ReasoningContent>{block.text}</ReasoningContent>
                    </Reasoning>
                  );

                case "file":
                  return (
                    <Attachment key={block.key} state="done" className="w-fit">
                      <AttachmentMedia
                        variant={
                          block.mimeType.startsWith("image/") ? "image" : "icon"
                        }
                      >
                        {block.mimeType.startsWith("image/") ? (
                          <img src={block.data} alt="" />
                        ) : (
                          <FileText />
                        )}
                      </AttachmentMedia>
                      <AttachmentContent>
                        <AttachmentTitle>{block.mimeType}</AttachmentTitle>
                      </AttachmentContent>
                    </Attachment>
                  );

                case "tool":
                  return (
                    <div key={block.key} className="flex flex-col gap-2">
                      <Tool className="mb-0">
                        <ToolHeader
                          title={block.name}
                          type={`tool-${block.name}`}
                          state={block.state}
                        />
                        <ToolContent>
                          <ToolInput input={block.input} />
                          <ToolOutput
                            output={block.output}
                            errorText={block.errorText}
                          />
                        </ToolContent>
                      </Tool>

                      {block.approval && (
                        <Confirmation
                          approval={block.approval}
                          state={block.state}
                        >
                          <ConfirmationRequest>
                            <ConfirmationTitle>
                              Moss wants to run <strong>{block.name}</strong>.
                            </ConfirmationTitle>
                          </ConfirmationRequest>
                          <ConfirmationAccepted>
                            <ConfirmationTitle>
                              You approved <strong>{block.name}</strong>.
                            </ConfirmationTitle>
                          </ConfirmationAccepted>
                          <ConfirmationRejected>
                            <ConfirmationTitle>
                              You declined <strong>{block.name}</strong>.
                            </ConfirmationTitle>
                          </ConfirmationRejected>
                          <ConfirmationActions>
                            <ConfirmationAction
                              variant="outline"
                              onClick={() =>
                                block.approvalId &&
                                onDeclineTool?.(block.approvalId)
                              }
                            >
                              Decline
                            </ConfirmationAction>
                            <ConfirmationAction
                              onClick={() =>
                                block.approvalId &&
                                onApproveTool?.(block.approvalId)
                              }
                            >
                              Approve
                            </ConfirmationAction>
                          </ConfirmationActions>
                        </Confirmation>
                      )}
                    </div>
                  );
              }
            })}

            {sources.length > 0 && (
              <Sources className="mb-0">
                <SourcesTrigger count={sources.length} />
                <SourcesContent>
                  {sources.map((source) => (
                    <Source
                      key={source.key}
                      href={source.url}
                      title={source.title}
                    />
                  ))}
                </SourcesContent>
              </Sources>
            )}
          </BubbleContent>
        </Bubble>

        {text && !isStreaming && (
          <MessageFooter>
            <Button variant="ghost" size="sm" onClick={copy}>
              {copied ? (
                <Check data-icon="inline-start" />
              ) : (
                <Copy data-icon="inline-start" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
            {onRegenerate && (
              <Button variant="ghost" size="sm" onClick={onRegenerate}>
                <RefreshCw data-icon="inline-start" />
                Regenerate
              </Button>
            )}
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}
