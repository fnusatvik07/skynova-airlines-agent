import { useEffect, useState } from "react";
import { useChat } from "./hooks/useChat";
import { Landing } from "./pages/Landing";
import { Chat } from "./pages/Chat";

const TOGGLE_KEY = "skynova.showToolCalls";
const VIEW_KEY = "skynova.view";

type View = "landing" | "chat";

export default function App() {
  const { messages, pending, send, retry } = useChat();

  const [view, setView] = useState<View>(() => {
    return (localStorage.getItem(VIEW_KEY) as View) ?? "landing";
  });

  const [showToolCalls, setShowToolCalls] = useState<boolean>(() => {
    const v = localStorage.getItem(TOGGLE_KEY);
    return v === null ? true : v === "true";
  });

  const [draft, setDraft] = useState("");

  useEffect(() => {
    localStorage.setItem(TOGGLE_KEY, String(showToolCalls));
  }, [showToolCalls]);

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  const goToChat = (prefill?: string) => {
    if (prefill) setDraft(prefill);
    setView("chat");
  };

  const newConversation = () => {
    // For single-turn no-memory, "new conversation" just clears the visible history.
    window.location.reload();
  };

  if (view === "landing") {
    return (
      <Landing
        onBegin={() => goToChat()}
        onPickSuggestion={(q) => goToChat(q)}
      />
    );
  }

  return (
    <Chat
      messages={messages}
      pending={pending}
      draft={draft}
      showToolCalls={showToolCalls}
      onSend={(text) => {
        setDraft("");
        send(text);
      }}
      onRetry={retry}
      onNewConversation={newConversation}
      onPickSuggestion={(q) => setDraft(q)}
      onBackToLanding={() => setView("landing")}
      onToggleToolCalls={setShowToolCalls}
    />
  );
}
