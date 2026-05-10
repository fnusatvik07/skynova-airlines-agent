import { Logo } from "./Logo";

const PHASES = [
  "Routing your question",
  "Searching the handbook",
  "Querying the database",
  "Composing the answer",
];

export function ThinkingIndicator() {
  return (
    <div className="flex items-start gap-3">
      <div className="flex-shrink-0 mt-1">
        <Logo size={32} tone="rust" />
      </div>
      <div className="flex-1">
        <div className="flex items-baseline gap-2 mb-1.5">
          <span
            style={{
              fontFamily: '"Fraunces", Georgia, serif',
              fontSize: "0.95rem",
              fontWeight: 500,
              letterSpacing: "-0.02em",
            }}
          >
            SkyNova
          </span>
          <span className="dep-label text-[10px]">· thinking</span>
        </div>
        <div className="bg-[#FFFFFF] border border-[#DDD3B8] rounded-[16px] rounded-tl-[6px] px-6 py-4 inline-flex items-center gap-3">
          <div className="flex items-center gap-1">
            {[0, 120, 240].map((d) => (
              <span
                key={d}
                className="w-1.5 h-1.5 rounded-full bg-[#C8623F]"
                style={{ animation: "var(--animate-pulse-soft)", animationDelay: `${d}ms` }}
              />
            ))}
          </div>
          <span className="text-[13.5px] text-[#5C564E]">
            <Cycler items={PHASES} interval={1800} />
          </span>
        </div>
      </div>
    </div>
  );
}

function Cycler({ items, interval }: { items: string[]; interval: number }) {
  return <CyclerImpl items={items} interval={interval} />;
}

import { useEffect, useState } from "react";

function CyclerImpl({ items, interval }: { items: string[]; interval: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % items.length), interval);
    return () => clearInterval(t);
  }, [items.length, interval]);
  return <span key={i} style={{ animation: "var(--animate-fade-in)" }}>{items[i]}</span>;
}
