/**
 * Decorative "boarding pass" element used in the landing hero.
 * It is a subtle nod to the airline domain — not a real ticket.
 */
export function BoardingPass() {
  return (
    <div className="relative" style={{ animation: "var(--animate-rise)", animationDelay: "180ms", animationFillMode: "both", opacity: 0 }}>
      {/* The card */}
      <div
        className="relative rounded-[18px] bg-[#FAF6E9] border border-[#DDD3B8] overflow-hidden shadow-[0_30px_60px_-25px_rgba(28,24,20,0.18),0_0_0_1px_rgba(28,24,20,0.04)]"
        style={{ transform: "rotate(-2.5deg)" }}
      >
        {/* Top strip with brand */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-dashed border-[#C9C0A8]">
          <div className="flex items-center gap-2">
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="7" fill="#C8623F" />
              <path d="M7.5 19.5 L13 11 L17 15.2 L22.5 12 L19.5 21 L16 17.5 L8.5 20.5 Z" fill="#FAF6E9" />
            </svg>
            <span style={{ fontFamily: '"Fraunces", serif', fontSize: "0.95rem", fontWeight: 500, letterSpacing: "-0.02em" }}>
              SkyNova
            </span>
          </div>
          <span className="dep-label">Routing Card · 2026</span>
        </div>

        {/* Route */}
        <div className="px-6 pt-7 pb-5">
          <div className="flex items-end justify-between gap-6">
            <div>
              <div className="dep-label mb-1">From</div>
              <div style={{ fontFamily: '"Fraunces", serif', fontSize: "2.4rem", fontWeight: 500, letterSpacing: "-0.04em", lineHeight: 1 }}>
                BOM
              </div>
              <div className="text-xs text-[#5C564E] mt-1.5">Mumbai · CSMIA</div>
            </div>

            {/* Curved route line */}
            <div className="flex-1 relative h-12 mx-2">
              <svg viewBox="0 0 220 48" className="absolute inset-0 w-full h-full" fill="none">
                <path
                  d="M 4 36 Q 110 -6 216 36"
                  stroke="#C8623F"
                  strokeWidth="1.5"
                  strokeDasharray="3 4"
                  strokeLinecap="round"
                />
                <circle cx="4" cy="36" r="2.5" fill="#C8623F" />
                <circle cx="216" cy="36" r="2.5" fill="#C8623F" />
                {/* Plane glyph mid-arc */}
                <g transform="translate(110, 5) rotate(0)">
                  <path d="M -7 4 L 0 0 L 7 4 L 1 4 L 1 9 L -1 9 L -1 4 Z" fill="#1F3D3A" />
                </g>
              </svg>
            </div>

            <div className="text-right">
              <div className="dep-label mb-1">To</div>
              <div style={{ fontFamily: '"Fraunces", serif', fontSize: "2.4rem", fontWeight: 500, letterSpacing: "-0.04em", lineHeight: 1 }}>
                JFK
              </div>
              <div className="text-xs text-[#5C564E] mt-1.5">New York · JFK</div>
            </div>
          </div>

          {/* Detail row */}
          <div className="grid grid-cols-3 gap-4 pt-6 mt-6 border-t border-dashed border-[#C9C0A8]">
            <div>
              <div className="dep-label">Flight</div>
              <div className="font-mono text-sm tracking-tight mt-1 text-[#1B1814]">SN401</div>
            </div>
            <div>
              <div className="dep-label">Date</div>
              <div className="font-mono text-sm tracking-tight mt-1 text-[#1B1814]">08 May 26</div>
            </div>
            <div>
              <div className="dep-label">Passenger</div>
              <div className="font-mono text-sm tracking-tight mt-1 text-[#1B1814]">A. MEHTA</div>
            </div>
          </div>
        </div>

        {/* Stub (dashed perforation simulated with notches) */}
        <div className="relative">
          <div className="absolute -left-2 top-0 w-4 h-4 rounded-full bg-[#F4F0E5] border-r border-t border-[#DDD3B8]" style={{ transform: "translateY(-50%)" }} />
          <div className="absolute -right-2 top-0 w-4 h-4 rounded-full bg-[#F4F0E5] border-l border-t border-[#DDD3B8]" style={{ transform: "translateY(-50%)" }} />
          <div className="border-t-2 border-dashed border-[#C9C0A8]" />
        </div>

        {/* Bottom strip */}
        <div className="px-6 py-4 grid grid-cols-3 gap-4 bg-[#F4F0E5]/50">
          <div>
            <div className="dep-label">Source</div>
            <div className="text-xs mt-0.5 text-[#1B1814]">Postgres · Mongo · RAG</div>
          </div>
          <div>
            <div className="dep-label">Latency</div>
            <div className="text-xs mt-0.5 text-[#1B1814]">~3 seconds</div>
          </div>
          <div>
            <div className="dep-label">Today</div>
            <div className="text-xs mt-0.5 text-[#1B1814]">2026-05-08</div>
          </div>
        </div>

        {/* Approved stamp */}
        <div className="absolute top-20 right-6 stamp">Now Operational</div>
      </div>

      {/* Drop shadow stack */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 rounded-[18px] bg-[#1B1814]/5"
        style={{ transform: "rotate(-5deg) translate(-8px, 12px)" }}
      />
    </div>
  );
}
