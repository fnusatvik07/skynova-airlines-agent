import { BookOpen, Database, MessagesSquare } from "lucide-react";

const ITEMS = [
  {
    n: "01",
    icon: BookOpen,
    label: "Policy Handbook",
    title: "8 sections, every clause searchable.",
    body:
      "Baggage allowance, refunds, loyalty, special assistance — every word in the SkyNova handbook embedded into pgvector. Citations come back with section numbers.",
    pill: "RAG",
  },
  {
    n: "02",
    icon: Database,
    label: "Operations Database",
    title: "Customers, flights, bookings.",
    body:
      "25 customers, 50 bookings, 15 flights, 8 airports, 5 aircraft — relational, joinable. The agent writes read-only SQL, with a 5-second statement timeout and an auto-LIMIT.",
    pill: "Postgres",
  },
  {
    n: "03",
    icon: MessagesSquare,
    label: "Support Signals",
    title: "Tickets, reviews, activity.",
    body:
      "20 tickets, 27 reviews, 40 activity logs in MongoDB. The agent ranges over typed filters and a whitelisted aggregation pipeline — never a free-form mongo shell.",
    pill: "Mongo",
  },
];

export function Capabilities() {
  return (
    <section id="capabilities" className="relative max-w-6xl mx-auto px-8 lg:px-12 py-20">
      <div className="flex items-baseline justify-between mb-12">
        <div>
          <div className="eyebrow mb-3">Three sources</div>
          <h2
            className="text-[#1B1814]"
            style={{
              fontFamily: '"Fraunces", Georgia, serif',
              fontSize: "clamp(1.8rem, 3.5vw, 2.6rem)",
              fontWeight: 400,
              letterSpacing: "-0.03em",
            }}
          >
            One conversation.
          </h2>
        </div>
        <div className="hidden lg:block text-xs text-[#5C564E] max-w-[280px] text-right">
          Every answer ends with the trail of tools the agent used to reach it. Toggle
          reasoning on the chat to see the receipts.
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {ITEMS.map((it, i) => {
          const Icon = it.icon;
          return (
            <article
              key={it.n}
              className="group relative bg-[#FFFFFF] border border-[#DDD3B8] rounded-[14px] p-7 hover:border-[#C8623F] transition-colors duration-300"
              style={{
                animation: "var(--animate-rise)",
                animationDelay: `${120 + i * 90}ms`,
                animationFillMode: "both",
                opacity: 0,
              }}
            >
              <div className="flex items-start justify-between mb-8">
                <span className="font-mono text-xs text-[#8B847A]">{it.n}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8623F] border border-[#C8623F]/40 rounded px-2 py-0.5">
                  {it.pill}
                </span>
              </div>

              <Icon className="w-7 h-7 text-[#1F3D3A] mb-5" strokeWidth={1.4} />

              <div className="dep-label mb-2">{it.label}</div>
              <h3
                className="text-[#1B1814] mb-3"
                style={{
                  fontFamily: '"Fraunces", Georgia, serif',
                  fontSize: "1.25rem",
                  fontWeight: 400,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.2,
                }}
              >
                {it.title}
              </h3>
              <p className="text-sm text-[#5C564E] leading-relaxed">{it.body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
