import ReactMarkdown from "react-markdown";
import { RotateCcw, AlertCircle } from "lucide-react";
import type { Message } from "../types";
import { ToolTrace } from "./ToolTrace";
import { Logo } from "./Logo";

type Props = {
  message: Message;
  showToolCalls: boolean;
  onRetry?: (text: string) => void;
};

export function ChatMessage({ message, showToolCalls, onRetry }: Props) {
  if (message.role === "user") {
    return <UserBubble text={message.text} />;
  }
  if (message.role === "error") {
    return <ErrorBubble message={message} onRetry={onRetry} />;
  }
  return <AssistantBubble message={message} showToolCalls={showToolCalls} />;
}

function UserBubble({ text }: { text: string }) {
  return (
    <div
      className="flex justify-end"
      style={{ animation: "var(--animate-rise)", animationFillMode: "both" }}
    >
      <div className="max-w-[78%] flex items-start gap-3 flex-row-reverse">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#1B1814] text-[#F4F0E5] flex items-center justify-center text-[12px] font-medium tracking-wide">
          You
        </div>
        <div className="bg-[#1B1814] text-[#F4F0E5] rounded-[16px] rounded-tr-[6px] px-5 py-3.5 text-[14.5px] leading-[1.55] whitespace-pre-wrap">
          {text}
        </div>
      </div>
    </div>
  );
}

function AssistantBubble({
  message,
  showToolCalls,
}: {
  message: Extract<Message, { role: "assistant" }>;
  showToolCalls: boolean;
}) {
  return (
    <div
      className="flex items-start gap-3"
      style={{ animation: "var(--animate-rise)", animationFillMode: "both" }}
    >
      <div className="flex-shrink-0 mt-1">
        <Logo size={32} tone="rust" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1.5">
          <span
            style={{
              fontFamily: '"Fraunces", Georgia, serif',
              fontSize: "0.95rem",
              fontWeight: 500,
              color: "#1B1814",
              letterSpacing: "-0.02em",
            }}
          >
            SkyNova
          </span>
          {message.elapsed_ms !== undefined && (
            <span className="dep-label text-[10px]">
              · answered in {(message.elapsed_ms / 1000).toFixed(1)}s
            </span>
          )}
        </div>

        {message.warnings.includes("max_iterations_reached") && (
          <div className="inline-flex items-center gap-1.5 mb-3 bg-[#F5E1B0] text-[#8C6815] px-2.5 py-1 rounded-md text-[11.5px]">
            <AlertCircle className="w-3 h-3" />
            Reasoning was cut short
          </div>
        )}

        <div className="bg-[#FFFFFF] border border-[#DDD3B8] rounded-[16px] rounded-tl-[6px] px-6 py-5">
          <div className="prose-skynova">
            <ReactMarkdown>{message.text}</ReactMarkdown>
          </div>
          {showToolCalls && (
            <ToolTrace toolCalls={message.tool_calls} elapsedMs={message.elapsed_ms} />
          )}
        </div>
      </div>
    </div>
  );
}

function ErrorBubble({
  message,
  onRetry,
}: {
  message: Extract<Message, { role: "error" }>;
  onRetry?: (text: string) => void;
}) {
  return (
    <div
      className="flex items-start gap-3"
      style={{ animation: "var(--animate-rise)", animationFillMode: "both" }}
    >
      <div className="flex-shrink-0 mt-1 w-8 h-8 rounded-full bg-[#F2D5D9] flex items-center justify-center">
        <AlertCircle className="w-4 h-4 text-[#B23A48]" strokeWidth={2.2} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="bg-[#FBF1F2] border border-[#E8B6BC] rounded-[16px] rounded-tl-[6px] px-5 py-4">
          <div className="text-[#8C2A36] text-[14px] font-medium mb-1">Couldn't complete that.</div>
          <div className="text-[#5C564E] text-[13px] mb-1">{message.text}</div>
          {message.requestId && (
            <div className="font-mono text-[10.5px] text-[#8B847A] mt-1">
              request_id: {message.requestId}
            </div>
          )}
          {onRetry && (
            <button
              onClick={() => onRetry(message.lastUserMessage)}
              className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-[#C8623F] hover:text-[#1B1814] font-medium transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.2} />
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
