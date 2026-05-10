import { useEffect, useRef } from "react";
import type { Message } from "../types";
import { MessageBubble } from "./MessageBubble";

type Props = {
  messages: Message[];
  pending: boolean;
  showToolCalls: boolean;
  onRetry: (text: string) => void;
};

export function MessageList({ messages, pending, showToolCalls, onRetry }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, pending]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto p-4 space-y-3">
        {messages.map(m => (
          <MessageBubble
            key={m.id}
            message={m}
            showToolCalls={showToolCalls}
            onRetry={m.role === "error" ? onRetry : undefined}
          />
        ))}
        {pending && (
          <div className="rounded-lg bg-surface border border-border px-4 py-3">
            <span className="inline-flex gap-1">
              <span className="animate-bounce">●</span>
              <span className="animate-bounce [animation-delay:120ms]">●</span>
              <span className="animate-bounce [animation-delay:240ms]">●</span>
            </span>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
