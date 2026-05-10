import { LandingNav } from "../components/LandingNav";
import { Hero } from "../components/Hero";
import { Capabilities } from "../components/Capabilities";
import { SuggestionDeck } from "../components/SuggestionDeck";

type Props = {
  onBegin: () => void;
  onPickSuggestion: (q: string) => void;
};

export function Landing({ onBegin, onPickSuggestion }: Props) {
  return (
    <div className="grain min-h-full bg-[#F4F0E5] text-[#1B1814]">
      <LandingNav onBegin={onBegin} />
      <Hero onBegin={onBegin} />
      <Capabilities />
      <SuggestionDeck onPick={onPickSuggestion} />

      <footer className="max-w-6xl mx-auto px-8 lg:px-12 py-10 border-t border-[#DDD3B8] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="dep-label">SkyNova · 2026</span>
          <span className="text-[#8B847A]">·</span>
          <span className="font-mono text-xs text-[#5C564E]">v0.1 — internal release</span>
        </div>
        <div className="font-mono text-xs text-[#5C564E]">
          gpt-4o-mini &nbsp; · &nbsp; LangChain v1 &nbsp; · &nbsp; FastAPI
        </div>
      </footer>
    </div>
  );
}
