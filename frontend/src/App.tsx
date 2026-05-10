import { useEffect, useState } from "react";
import { useChat } from "./hooks/useChat";
import { HeaderBar } from "./components/HeaderBar";
import { MessageList } from "./components/MessageList";
import { ChatInput } from "./components/ChatInput";

const SUGGESTIONS = [
  "Customer 3 complained about flight SN401. What is our delay compensation policy, what did they actually fly, and what is the ticket status?",
  "For SN301, who was affected, what is our cancellation policy, and what did the affected passengers say?",
  "How much has Aarav Mehta spent with us this year, what tier is he, and what miles bonus should his Business class trip have earned per the program?",
  "Which flights had the lowest average ratings recently, and what did passengers complain about?",
];

const TOGGLE_KEY = "skynova.showToolCalls";

export default function App() {
  const { messages, pending, send, retry } = useChat();
  const [showToolCalls, setShowToolCalls] = useState<boolean>(() => {
    const v = localStorage.getItem(TOGGLE_KEY);
    return v === null ? true : v === "true";
  });
  const [draft, setDraft] = useState("");

  useEffect(() => {
    localStorage.setItem(TOGGLE_KEY, String(showToolCalls));
  }, [showToolCalls]);

  const empty = messages.length === 0 && !pending;

  return (
    <div className="flex flex-col h-full">
      <HeaderBar showToolCalls={showToolCalls} onToggle={setShowToolCalls} />

      {empty ? (
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto p-6">
            <h2 className="text-text-muted mb-4">Try one of these:</h2>
            <div className="grid gap-2">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setDraft(s)}
                  className="text-left rounded-lg border border-border bg-surface p-3 hover:border-accent hover:bg-surface-muted text-sm text-text"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <MessageList
          messages={messages}
          pending={pending}
          showToolCalls={showToolCalls}
          onRetry={retry}
        />
      )}

      <ChatInput onSend={send} disabled={pending} initialValue={draft} />
    </div>
  );
}
