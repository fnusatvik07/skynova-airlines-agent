import type { ToolCall } from "../types";

type Props = { toolCalls: ToolCall[]; elapsedMs?: number };

export function ToolCallsPanel({ toolCalls, elapsedMs }: Props) {
  // Real implementation in Task 15.
  void elapsedMs;
  return <div className="text-xs text-text-muted mt-2">{toolCalls.length} tool calls (panel TODO)</div>;
}
