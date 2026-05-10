export type ToolCall = {
  tool: string;
  input: unknown;
  output_preview?: string;
};

export type ChatResponse = {
  answer: string;
  tool_calls: ToolCall[];
  warnings: string[];
  elapsed_ms: number;
};

export type Message =
  | { id: string; role: "user"; text: string }
  | {
      id: string;
      role: "assistant";
      text: string;
      tool_calls: ToolCall[];
      warnings: string[];
      elapsed_ms: number;
    }
  | { id: string; role: "error"; text: string; lastUserMessage: string; requestId?: string };
