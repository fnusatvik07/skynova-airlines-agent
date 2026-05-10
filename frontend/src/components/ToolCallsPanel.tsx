import { useState } from "react";
import type { ToolCall } from "../types";

type Props = { toolCalls: ToolCall[]; elapsedMs?: number };

export function ToolCallsPanel({ toolCalls, elapsedMs }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-border pt-2 text-sm text-text-muted">
      <button
        onClick={() => setOpen(o => !o)}
        className="text-xs underline hover:text-accent"
      >
        {open ? "Hide" : "Show"} reasoning ({toolCalls.length} step{toolCalls.length === 1 ? "" : "s"}
        {elapsedMs ? `, ${elapsedMs}ms` : ""})
      </button>
      {open && (
        <ol className="mt-2 space-y-2">
          {toolCalls.map((tc, i) => (
            <li key={i} className="rounded bg-surface-muted p-2 font-mono text-xs">
              <div><span className="text-accent">{tc.tool}</span>(</div>
              <div className="pl-4 break-all">{JSON.stringify(tc.input)}</div>
              <div>)</div>
              {tc.output_preview && (
                <div className="mt-1 pl-4 text-text-muted">→ {tc.output_preview}</div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
