import { Logo, Wordmark } from "./Logo";

type Props = { onBegin: () => void };

export function LandingNav({ onBegin }: Props) {
  return (
    <nav className="relative z-10 max-w-6xl mx-auto px-8 lg:px-12 pt-8 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Logo size={34} tone="rust" />
        <Wordmark />
        <span className="hidden sm:inline-block ml-3 dep-label border-l border-[#C9C0A8] pl-3">
          Internal · Demo
        </span>
      </div>

      <div className="flex items-center gap-2">
        <a
          href="https://github.com"
          onClick={(e) => e.preventDefault()}
          className="hidden sm:inline-block dep-label hover:text-[#1B1814] transition-colors"
        >
          docs
        </a>
        <button
          onClick={onBegin}
          className="ml-3 inline-flex items-center gap-2 bg-transparent border border-[#1B1814]/20 hover:border-[#1B1814] text-[#1B1814] px-4 py-2 rounded-full text-sm transition-colors"
        >
          Open chat
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
