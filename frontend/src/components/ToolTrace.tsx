import { useState } from "react";
import { ChevronDown, Database, BookOpen, MessagesSquare, Wrench } from "lucide-react";
import type { ToolCall } from "../types";

type Props = { toolCalls: ToolCall[]; elapsedMs?: number };

const TOOL_META: Record<string, { label: string; Icon: typeof Database; tone: string; bg: string }> = {
  sql_query:        { label: "Postgres",  Icon: Database,        tone: "#1F3D3A", bg: "#A7BFB9" },
  mongo_query:      { label: "Mongo",     Icon: MessagesSquare,  tone: "#1F3D3A", bg: "#A7BFB9" },
  handbook_search:  { label: "Handbook",  Icon: BookOpen,        tone: "#C8623F", bg: "#E8C7B8" },
};

export function ToolTrace({ toolCalls, elapsedMs }: Props) {
  const [open, setOpen] = useState(false);
  if (!toolCalls.length) return null;

  return (
    <div className="mt-4 border-t border-[#E5DFCE] pt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="group flex items-center gap-2 text-[#5C564E] hover:text-[#1B1814] transition-colors"
      >
        <span
          className="dep-label group-hover:text-[#C8623F] transition-colors"
        >
          Trace
        </span>
        <span className="font-mono text-[11px] text-[#8B847A]">
          · {toolCalls.length} step{toolCalls.length === 1 ? "" : "s"}
          {elapsedMs ? ` · ${(elapsedMs / 1000).toFixed(1)}s` : ""}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 ml-1 transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={2.2}
        />
      </button>

      {open && (
        <ol className="mt-4 relative pl-7 flex flex-col gap-3" style={{ animation: "var(--animate-fade-in)" }}>
          {/* vertical line */}
          <div
            aria-hidden
            className="absolute left-[10px] top-2 bottom-2 w-px bg-gradient-to-b from-[#C8623F]/40 via-[#DDD3B8] to-[#DDD3B8]"
          />
          {toolCalls.map((tc, i) => (
            <ToolStep key={i} index={i + 1} tc={tc} />
          ))}
        </ol>
      )}
    </div>
  );
}

function ToolStep({ index, tc }: { index: number; tc: ToolCall }) {
  const meta = TOOL_META[tc.tool] ?? { label: tc.tool, Icon: Wrench, tone: "#5C564E", bg: "#DDD3B8" };
  const { Icon } = meta;

  return (
    <li className="relative">
      {/* Node */}
      <div
        className="absolute -left-7 top-1 w-5 h-5 rounded-full flex items-center justify-center border-2 border-[#F4F0E5]"
        style={{ background: meta.bg }}
      >
        <Icon className="w-2.5 h-2.5" style={{ color: meta.tone }} strokeWidth={2.5} />
      </div>

      {/* Card */}
      <div className="bg-[#FAF6E9] border border-[#DDD3B8] rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-[#F4F0E5]/80 border-b border-[#DDD3B8]">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-[#8B847A]">{String(index).padStart(2, "0")}</span>
            <span
              className="font-mono text-[11px] uppercase tracking-[0.12em]"
              style={{ color: meta.tone }}
            >
              {meta.label}
            </span>
            <span className="font-mono text-[12px] text-[#1B1814]">{tc.tool}</span>
          </div>
        </div>

        <div className="px-3 py-2.5 font-mono text-[11.5px] text-[#3D372F] break-all whitespace-pre-wrap leading-[1.55]">
          {formatInput(tc.input)}
        </div>

        {tc.output_preview && (
          <div className="px-3 py-2 border-t border-dashed border-[#DDD3B8] bg-[#FFFFFF]">
            <div className="dep-label mb-1">Result</div>
            <div className="font-mono text-[11px] text-[#5C564E] leading-[1.55] break-all line-clamp-4">
              {tc.output_preview}
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function formatInput(input: unknown): string {
  if (typeof input === "string") return input;
  try {
    return JSON.stringify(input, null, 2);
  } catch {
    return String(input);
  }
}
