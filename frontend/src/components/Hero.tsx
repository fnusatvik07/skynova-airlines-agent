import { ArrowRight } from "lucide-react";
import { BoardingPass } from "./BoardingPass";

type Props = { onBegin: () => void };

export function Hero({ onBegin }: Props) {
  return (
    <section className="relative overflow-hidden">
      {/* Background dot grid, fades at edges */}
      <div
        aria-hidden
        className="dot-grid absolute inset-0 opacity-50"
        style={{
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, black 30%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, black 30%, transparent 80%)",
        }}
      />

      <div className="relative max-w-6xl mx-auto px-8 lg:px-12 pt-16 pb-24">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-16 items-center">
          {/* Copy */}
          <div className="relative">
            <div
              className="eyebrow mb-6 flex items-center gap-3"
              style={{ animation: "var(--animate-rise)", animationDelay: "0ms", animationFillMode: "both", opacity: 0 }}
            >
              <span className="w-8 h-px bg-[#C8623F]" />
              SkyNova · Internal AI Agent
            </div>

            <h1
              className="text-[#1B1814] leading-[0.95] tracking-tight"
              style={{
                fontFamily: '"Fraunces", Georgia, serif',
                fontWeight: 400,
                fontSize: "clamp(2.6rem, 6vw, 4.5rem)",
                letterSpacing: "-0.035em",
                fontVariationSettings: '"opsz" 144, "SOFT" 30',
                animation: "var(--animate-rise-slow)",
                animationDelay: "60ms",
                animationFillMode: "both",
                opacity: 0,
              }}
            >
              Answers across<br />
              <em style={{ fontStyle: "italic", color: "#C8623F", fontWeight: 350 }}>
                the airline,
              </em><br />
              in plain English.
            </h1>

            <p
              className="mt-7 text-[17px] leading-[1.6] text-[#3D372F] max-w-[480px]"
              style={{ animation: "var(--animate-rise-slow)", animationDelay: "200ms", animationFillMode: "both", opacity: 0 }}
            >
              SkyNova is the agent that ties together your policy handbook, your operational
              database, and your support tickets. Ask one question — get a grounded answer
              with the receipts to back it up.
            </p>

            <div
              className="flex items-center gap-5 mt-10"
              style={{ animation: "var(--animate-rise-slow)", animationDelay: "320ms", animationFillMode: "both", opacity: 0 }}
            >
              <button
                onClick={onBegin}
                className="group inline-flex items-center gap-3 bg-[#1B1814] text-[#F4F0E5] pl-6 pr-5 py-4 rounded-full text-sm font-medium tracking-tight hover:bg-[#C8623F] transition-colors duration-300"
              >
                <span>Begin a conversation</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={2.2} />
              </button>

              <a
                href="#capabilities"
                className="text-sm text-[#5C564E] hover:text-[#1B1814] underline underline-offset-4 decoration-[#C8623F]/40 hover:decoration-current transition-colors"
              >
                What can it do?
              </a>
            </div>

            {/* Trust strip */}
            <div
              className="mt-12 pt-6 border-t border-dashed border-[#C9C0A8] flex flex-wrap items-baseline gap-x-8 gap-y-2"
              style={{ animation: "var(--animate-fade-in)", animationDelay: "500ms", animationFillMode: "both", opacity: 0 }}
            >
              <span className="dep-label">Connected to</span>
              <span className="font-mono text-xs text-[#1B1814]">Supabase Postgres</span>
              <span className="font-mono text-xs text-[#1B1814]">MongoDB Atlas</span>
              <span className="font-mono text-xs text-[#1B1814]">pgvector RAG</span>
            </div>
          </div>

          {/* Boarding pass visual */}
          <div className="lg:pl-8">
            <BoardingPass />
          </div>
        </div>
      </div>
    </section>
  );
}
