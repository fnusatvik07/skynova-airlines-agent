import { useCallback, useState } from "react";
import { postChat } from "../api";
import type { Message } from "../types";

function newId(): string {
  return Math.random().toString(36).slice(2);
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);

  const send = useCallback(async (text: string) => {
    if (!text.trim()) return;
    const userMsg: Message = { id: newId(), role: "user", text };
    setMessages(m => [...m, userMsg]);
    setPending(true);
    try {
      const res = await postChat(text);
      setMessages(m => [...m, {
        id: newId(),
        role: "assistant",
        text: res.answer,
        tool_calls: res.tool_calls,
        warnings: res.warnings,
        elapsed_ms: res.elapsed_ms,
      }]);
    } catch (err) {
      const e = err as Error & { requestId?: string };
      setMessages(m => [...m, {
        id: newId(),
        role: "error",
        text: e.message || "Network error",
        lastUserMessage: text,
        requestId: e.requestId,
      }]);
    } finally {
      setPending(false);
    }
  }, []);

  const retry = useCallback((text: string) => {
    // Drop the trailing error message before retrying
    setMessages(m => {
      const lastIsError = m[m.length - 1]?.role === "error";
      return lastIsError ? m.slice(0, -1) : m;
    });
    return send(text);
  }, [send]);

  return { messages, pending, send, retry };
}
