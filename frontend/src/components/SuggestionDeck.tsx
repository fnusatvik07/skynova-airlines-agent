import { ArrowUpRight } from "lucide-react";

const SUGGESTIONS: { tools: string[]; question: string }[] = [
  {
    tools: ["Handbook", "SQL", "Mongo"],
    question:
      "Customer 3 complained about flight SN401. What is our delay compensation policy, what did they actually fly, and what is the ticket status?",
  },
  {
    tools: ["SQL", "Handbook", "Mongo"],
    question:
      "For SN301, who was affected, what is our cancellation policy, and what did the affected passengers say?",
  },
  {
    tools: ["SQL", "Handbook"],
    question:
      "How much has Aarav Mehta spent with us this year, what tier is he, and what miles bonus should his Business class trip have earned?",
  },
  {
    tools: ["Mongo"],
    question:
      "Which flights had the lowest average ratings recently, and what did passengers complain about?",
  },
];

type Props = { onPick: (q: string) => void };

export function SuggestionDeck({ onPick }: Props) {
  return (
    <section className="relative max-w-6xl mx-auto px-8 lg:px-12 pb-24">
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="eyebrow mb-3">Try asking</div>
          <h2
            className="text-[#1B1814]"
            style={{
              fontFamily: '"Fraunces", Georgia, serif',
              fontSize: "clamp(1.8rem, 3.5vw, 2.6rem)",
              fontWeight: 400,
              letterSpacing: "-0.03em",
            }}
          >
            Four questions, one click.
          </h2>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {SUGGESTIONS.map((s, i) => (
          <button
            key={i}
            onClick={() => onPick(s.question)}
            className="group flex flex-col text-left bg-[#FAF6E9] hover:bg-[#FFFFFF] border border-[#DDD3B8] hover:border-[#C8623F] rounded-[14px] p-6 transition-all duration-300 min-h-[200px]"
            style={{
              animation: "var(--animate-rise)",
              animationDelay: `${i * 70}ms`,
              animationFillMode: "both",
              opacity: 0,
            }}
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div className="flex flex-wrap gap-1.5">
                {s.tools.map((t) => (
                  <span
                    key={t}
                    className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#1F3D3A] bg-[#A7BFB9]/30 rounded px-2 py-0.5 leading-[1.6]"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <ArrowUpRight
                className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#8B847A] group-hover:text-[#C8623F] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all"
                strokeWidth={2}
              />
            </div>
            <p
              className="text-[#1B1814] flex-1"
              style={{
                fontFamily: '"Fraunces", Georgia, serif',
                fontSize: "1.05rem",
                fontWeight: 400,
                letterSpacing: "-0.015em",
                lineHeight: 1.45,
              }}
            >
              "{s.question}"
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}

export const SUGGESTION_TEXTS = SUGGESTIONS.map((s) => s.question);
