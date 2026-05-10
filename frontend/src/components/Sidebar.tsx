import { Plus, BookOpen, Database, MessagesSquare, Sparkles, ArrowLeft } from "lucide-react";
import { Logo, Wordmark } from "./Logo";
import { SUGGESTION_TEXTS } from "./SuggestionDeck";

type Props = {
  onNewConversation: () => void;
  onPickSuggestion: (q: string) => void;
  onBackToLanding: () => void;
};

export function Sidebar({
  onNewConversation,
  onPickSuggestion,
  onBackToLanding,
}: Props) {
  return (
    <aside className="hidden md:flex flex-col h-full w-[290px] flex-shrink-0 bg-[#EFE9D8] border-r border-[#DDD3B8] py-5 px-4 gap-5">
      {/* Brand */}
      <button
        onClick={onBackToLanding}
        className="group flex items-center gap-2.5 px-2 py-1 rounded-md hover:bg-[#1B1814]/5 transition-colors"
        title="Back to landing"
      >
        <Logo size={28} tone="rust" />
        <div className="flex-1 text-left leading-tight">
          <Wordmark />
          <div className="dep-label text-[9px] mt-0.5">Internal AI Agent</div>
        </div>
        <ArrowLeft className="w-3.5 h-3.5 text-[#8B847A] opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>

      {/* New conversation */}
      <button
        onClick={onNewConversation}
        className="group flex items-center gap-2.5 bg-[#1B1814] hover:bg-[#C8623F] text-[#F4F0E5] px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors"
      >
        <Plus className="w-4 h-4" strokeWidth={2.4} />
        <span>New conversation</span>
      </button>

      {/* Suggestions */}
      <div className="flex-1 overflow-y-auto -mx-1 px-1 min-h-0">
        <div className="dep-label px-2 mb-3 flex items-center gap-2">
          <Sparkles className="w-3 h-3" />
          Try asking
        </div>
        <ul className="flex flex-col gap-2">
          {SUGGESTION_TEXTS.map((q, i) => (
            <li key={i}>
              <button
                onClick={() => onPickSuggestion(q)}
                className="group w-full text-left bg-transparent hover:bg-[#FAF6E9] border border-transparent hover:border-[#DDD3B8] rounded-md p-2.5 transition-colors flex gap-2"
                title={q}
              >
                <span
                  aria-hidden
                  className="flex-shrink-0 mt-1 w-1 h-1 rounded-full bg-[#C8623F]"
                />
                <span className="text-[12.5px] leading-[1.5] text-[#3D372F] group-hover:text-[#1B1814] line-clamp-3">
                  {q}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {/* Sources */}
        <div className="dep-label px-2 mt-7 mb-2.5">Sources</div>
        <ul className="flex flex-col gap-0.5">
          <SourceRow icon={BookOpen} label="Policy handbook" detail="pgvector" />
          <SourceRow icon={Database} label="Operations DB" detail="Postgres" />
          <SourceRow icon={MessagesSquare} label="Support data" detail="Mongo" />
        </ul>
      </div>

      {/* Footer: status */}
      <div className="border-t border-[#DDD3B8] pt-3 flex items-center gap-2 px-2">
        <span
          className="w-1.5 h-1.5 rounded-full bg-[#1F3D3A] flex-shrink-0"
          style={{ animation: "var(--animate-pulse-soft)" }}
        />
        <span className="dep-label">Today · 2026-05-08 · gpt-4o-mini</span>
      </div>
    </aside>
  );
}

function SourceRow({
  icon: Icon,
  label,
  detail,
}: {
  icon: typeof BookOpen;
  label: string;
  detail: string;
}) {
  return (
    <li className="flex items-center gap-2.5 px-2 py-1.5 text-[12.5px]">
      <Icon className="w-3.5 h-3.5 text-[#1F3D3A] flex-shrink-0" strokeWidth={1.6} />
      <span className="text-[#1B1814] truncate">{label}</span>
      <span className="ml-auto font-mono text-[10px] text-[#8B847A] flex-shrink-0">
        {detail}
      </span>
    </li>
  );
}
