import { Sidebar } from "../components/Sidebar";
import { ChatTopBar } from "../components/ChatTopBar";
import { MessageList } from "../components/MessageList";
import { ChatComposer } from "../components/ChatComposer";
import { EmptyChat } from "../components/EmptyChat";
import type { Message } from "../types";

type Props = {
  messages: Message[];
  pending: boolean;
  draft: string;
  showToolCalls: boolean;
  onSend: (text: string) => void;
  onRetry: (text: string) => void;
  onNewConversation: () => void;
  onPickSuggestion: (q: string) => void;
  onBackToLanding: () => void;
  onToggleToolCalls: (next: boolean) => void;
};

export function Chat(props: Props) {
  const empty = props.messages.length === 0 && !props.pending;
  return (
    <div className="grain h-full flex bg-[#F4F0E5]">
      <Sidebar
        onNewConversation={props.onNewConversation}
        onPickSuggestion={props.onPickSuggestion}
        onBackToLanding={props.onBackToLanding}
      />
      <main className="flex-1 flex flex-col min-w-0">
        <ChatTopBar
          messageCount={props.messages.length}
          showToolCalls={props.showToolCalls}
          onToggleToolCalls={props.onToggleToolCalls}
        />
        {empty ? (
          <EmptyChat />
        ) : (
          <MessageList
            messages={props.messages}
            pending={props.pending}
            showToolCalls={props.showToolCalls}
            onRetry={props.onRetry}
          />
        )}
        <ChatComposer
          onSend={props.onSend}
          disabled={props.pending}
          initialValue={props.draft}
        />
      </main>
    </div>
  );
}
