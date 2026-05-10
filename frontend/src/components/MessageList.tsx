import { useEffect, useRef } from "react";
import type { Message } from "../types";
import { ChatMessage } from "./ChatMessage";
import { ThinkingIndicator } from "./ThinkingIndicator";

type Props = {
  messages: Message[];
  pending: boolean;
  showToolCalls: boolean;
  onRetry: (text: string) => void;
};

export function MessageList({ messages, pending, showToolCalls, onRetry }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 lg:px-10 py-8 flex flex-col gap-7">
        {messages.map((m) => (
          <ChatMessage
            key={m.id}
            message={m}
            showToolCalls={showToolCalls}
            onRetry={m.role === "error" ? onRetry : undefined}
          />
        ))}
        {pending && <ThinkingIndicator />}
        <div ref={endRef} />
      </div>
    </div>
  );
}
