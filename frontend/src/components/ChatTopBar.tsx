import { Eye, EyeOff } from "lucide-react";

type Props = {
  messageCount: number;
  showToolCalls: boolean;
  onToggleToolCalls: (next: boolean) => void;
};

export function ChatTopBar({ messageCount, showToolCalls, onToggleToolCalls }: Props) {
  return (
    <div className="flex items-center justify-between gap-4 px-6 lg:px-10 py-4 border-b border-[#DDD3B8] bg-[#F4F0E5]/85 backdrop-blur-md sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <h2
          className="text-[#1B1814] truncate"
          style={{
            fontFamily: '"Fraunces", Georgia, serif',
            fontSize: "1.15rem",
            fontWeight: 500,
            letterSpacing: "-0.02em",
          }}
        >
          {messageCount === 0 ? "Conversation" : "Conversation in progress"}
        </h2>
        <span className="hidden lg:flex items-center gap-3 ml-2 pl-3 border-l border-[#DDD3B8]">
          <Status label="Postgres" />
          <Status label="Mongo" />
          <Status label="RAG" />
        </span>
      </div>

      {/* Reasoning toggle — primary control, always visible */}
      <button
        onClick={() => onToggleToolCalls(!showToolCalls)}
        aria-pressed={showToolCalls}
        className={`group flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all flex-shrink-0 ${
          showToolCalls
            ? "bg-[#1B1814] border-[#1B1814] text-[#F4F0E5] hover:bg-[#C8623F] hover:border-[#C8623F]"
            : "bg-transparent border-[#DDD3B8] text-[#5C564E] hover:border-[#1B1814] hover:text-[#1B1814]"
        }`}
        title={showToolCalls ? "Click to hide reasoning" : "Click to show reasoning"}
      >
        {showToolCalls ? (
          <Eye className="w-3.5 h-3.5" strokeWidth={2.2} />
        ) : (
          <EyeOff className="w-3.5 h-3.5" strokeWidth={2.2} />
        )}
        <span className="text-[12.5px] font-medium">
          {showToolCalls ? "Reasoning · on" : "Reasoning · off"}
        </span>
      </button>
    </div>
  );
}

function Status({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className="w-1.5 h-1.5 rounded-full bg-[#1F3D3A]"
        style={{ animation: "var(--animate-pulse-soft)" }}
      />
      <span className="dep-label">{label}</span>
    </div>
  );
}
