import ReactMarkdown from "react-markdown";
import type { Message } from "../types";
import { ToolCallsPanel } from "./ToolCallsPanel";

type Props = { message: Message; showToolCalls: boolean; onRetry?: (text: string) => void };

export function MessageBubble({ message, showToolCalls, onRetry }: Props) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="rounded-lg bg-surface-muted px-4 py-3 max-w-[85%] whitespace-pre-wrap">
          {message.text}
        </div>
      </div>
    );
  }
  if (message.role === "error") {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-4 py-3">
        <div>{message.text}</div>
        {message.requestId && (
          <div className="text-xs mt-1 font-mono">request_id: {message.requestId}</div>
        )}
        {onRetry && (
          <button
            onClick={() => onRetry(message.lastUserMessage)}
            className="mt-2 text-sm underline text-accent"
          >
            Retry
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-lg bg-surface border border-border px-4 py-3">
      {message.warnings.includes("max_iterations_reached") && (
        <div className="mb-2 inline-block rounded-full bg-amber-100 text-amber-800 text-xs px-2 py-1">
          Reasoning was cut short
        </div>
      )}
      <div className="prose prose-sm max-w-none">
        <ReactMarkdown>{message.text}</ReactMarkdown>
      </div>
      {showToolCalls && message.tool_calls.length > 0 && (
        <ToolCallsPanel toolCalls={message.tool_calls} elapsedMs={message.elapsed_ms} />
      )}
    </div>
  );
}
