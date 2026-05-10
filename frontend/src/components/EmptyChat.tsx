import { Sparkles } from "lucide-react";
import { Logo } from "./Logo";

export function EmptyChat() {
  return (
    <div className="h-full flex items-center justify-center px-8">
      <div className="text-center max-w-lg" style={{ animation: "var(--animate-fade-in)" }}>
        <div className="inline-flex items-center justify-center w-14 h-14 mb-6 relative">
          <div className="absolute inset-0 rounded-full bg-[#E8C7B8]/40" style={{ animation: "var(--animate-pulse-soft)" }} />
          <Logo size={48} tone="rust" />
        </div>

        <h2
          className="text-[#1B1814] mb-3"
          style={{
            fontFamily: '"Fraunces", Georgia, serif',
            fontSize: "1.7rem",
            fontWeight: 400,
            letterSpacing: "-0.025em",
            lineHeight: 1.2,
          }}
        >
          What can SkyNova<br />pull together for you?
        </h2>

        <p className="text-[14.5px] text-[#5C564E] leading-[1.6] mb-6">
          Ask anything across passenger service, operations, or policy. The agent will
          decide which tools to call and show you the trail.
        </p>

        <div className="inline-flex items-center gap-2 dep-label">
          <Sparkles className="w-3 h-3 text-[#C8623F]" />
          Pick a suggestion from the sidebar, or just type
        </div>
      </div>
    </div>
  );
}
