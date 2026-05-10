import { Menu } from "lucide-react";

type Props = { messageCount: number };

export function ChatTopBar({ messageCount }: Props) {
  return (
    <div className="flex items-center justify-between px-6 lg:px-10 py-4 border-b border-[#DDD3B8] bg-[#F4F0E5]/80 backdrop-blur-md sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          className="md:hidden text-[#5C564E] hover:text-[#1B1814]"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h2
          className="text-[#1B1814]"
          style={{
            fontFamily: '"Fraunces", Georgia, serif',
            fontSize: "1.15rem",
            fontWeight: 500,
            letterSpacing: "-0.02em",
          }}
        >
          {messageCount === 0 ? "Conversation" : "Conversation in progress"}
        </h2>
      </div>

      <div className="flex items-center gap-3">
        <Status label="Postgres" />
        <Status label="Mongo" />
        <Status label="RAG" />
      </div>
    </div>
  );
}

function Status({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-[#1F3D3A]" style={{ animation: "var(--animate-pulse-soft)" }} />
      <span className="dep-label">{label}</span>
    </div>
  );
}
