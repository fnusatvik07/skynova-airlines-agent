import { Plus, BookOpen, Database, MessagesSquare, Sparkles, ArrowLeft } from "lucide-react";
import { Logo, Wordmark } from "./Logo";
import { SUGGESTION_TEXTS } from "./SuggestionDeck";

type Props = {
  onNewConversation: () => void;
  onPickSuggestion: (q: string) => void;
  onBackToLanding: () => void;
  showToolCalls: boolean;
  onToggleToolCalls: (next: boolean) => void;
};

export function Sidebar({
  onNewConversation,
  onPickSuggestion,
  onBackToLanding,
  showToolCalls,
  onToggleToolCalls,
}: Props) {
  return (
    <aside className="hidden md:flex flex-col h-full w-[290px] bg-[#EFE9D8] border-r border-[#DDD3B8] py-5 px-4 gap-5">
      {/* Brand */}
      <button
        onClick={onBackToLanding}
        className="group flex items-center gap-2.5 px-2 py-1 rounded-md hover:bg-[#1B1814]/5 transition-colors"
        title="Back to landing"
      >
        <Logo size={28} tone="rust" />
        <div className="flex-1 text-left">
          <Wordmark />
          <div className="dep-label text-[9px] -mt-0.5">Internal AI Agent</div>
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
      <div className="flex-1 overflow-y-auto -mx-1 px-1">
        <div className="dep-label px-2 mb-2.5 flex items-center gap-2">
          <Sparkles className="w-3 h-3" />
          Try asking
        </div>
        <ul className="flex flex-col gap-1">
          {SUGGESTION_TEXTS.map((q, i) => (
            <li key={i}>
              <button
                onClick={() => onPickSuggestion(q)}
                className="group w-full text-left text-[13px] leading-snug text-[#3D372F] hover:text-[#1B1814] hover:bg-[#FAF6E9] rounded-md px-2.5 py-2 transition-colors line-clamp-2"
                title={q}
              >
                <span className="font-mono text-[10px] text-[#C8623F] mr-1.5">·</span>
                {truncate(q, 84)}
              </button>
            </li>
          ))}
        </ul>

        {/* Sources */}
        <div className="dep-label px-2 mt-7 mb-2.5">Sources</div>
        <ul className="flex flex-col gap-0.5 px-1">
          <SourceRow icon={BookOpen} label="Policy handbook" detail="31 chunks · pgvector" />
          <SourceRow icon={Database} label="Operations DB" detail="5 tables · Postgres" />
          <SourceRow icon={MessagesSquare} label="Support data" detail="3 collections · Mongo" />
        </ul>
      </div>

      {/* Footer: toggle + status */}
      <div className="border-t border-[#DDD3B8] pt-4 flex flex-col gap-3">
        <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#3D372F] cursor-pointer px-2">
          <span>Show reasoning</span>
          <Toggle checked={showToolCalls} onChange={onToggleToolCalls} />
        </label>
        <div className="flex items-center gap-2 px-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1F3D3A]" style={{ animation: "var(--animate-pulse-soft)" }} />
          <span className="dep-label">Today · 2026-05-08</span>
        </div>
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
      <Icon className="w-3.5 h-3.5 text-[#1F3D3A]" strokeWidth={1.6} />
      <span className="text-[#1B1814]">{label}</span>
      <span className="ml-auto font-mono text-[10px] text-[#8B847A]">{detail}</span>
    </li>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-8 h-[18px] rounded-full transition-colors ${
        checked ? "bg-[#C8623F]" : "bg-[#C9C0A8]"
      }`}
    >
      <span
        className="absolute top-[2px] left-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform"
        style={{ transform: checked ? "translateX(14px)" : "translateX(0)" }}
      />
    </button>
  );
}

function truncate(s: string, n: number) {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}
