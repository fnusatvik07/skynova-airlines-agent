import { useEffect, useRef, useState, KeyboardEvent } from "react";
import { ArrowUp, CornerDownLeft } from "lucide-react";

type Props = {
  onSend: (text: string) => void;
  disabled?: boolean;
  initialValue?: string;
};

export function ChatComposer({ onSend, disabled, initialValue = "" }: Props) {
  const [text, setText] = useState(initialValue);
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialValue) {
      setText(initialValue);
      ref.current?.focus();
    }
  }, [initialValue]);

  // Auto-resize textarea
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 220) + "px";
  }, [text]);

  const submit = () => {
    if (!text.trim() || disabled) return;
    onSend(text);
    setText("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const canSend = !disabled && text.trim().length > 0;

  return (
    <div className="px-6 lg:px-10 pb-6 pt-3 bg-gradient-to-t from-[#F4F0E5] via-[#F4F0E5] to-[#F4F0E5]/0">
      <div className="max-w-3xl mx-auto">
        <div
          className={`relative bg-[#FFFFFF] rounded-[18px] border transition-all ${
            focused
              ? "border-[#C8623F] shadow-[0_0_0_3px_rgba(200,98,63,0.12),0_8px_24px_-12px_rgba(28,24,20,0.18)]"
              : "border-[#DDD3B8] shadow-[0_4px_18px_-10px_rgba(28,24,20,0.18)]"
          }`}
        >
          <textarea
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Ask SkyNova about flights, policy, or support..."
            rows={1}
            disabled={disabled}
            className="block w-full bg-transparent text-[#1B1814] placeholder:text-[#8B847A] resize-none outline-none px-5 pt-4 pb-2 text-[15px] leading-[1.55] max-h-[220px] disabled:opacity-60"
          />

          <div className="flex items-center justify-between px-4 pb-3 pt-1">
            <div className="flex items-center gap-3 text-[#8B847A] text-xs">
              <span className="inline-flex items-center gap-1.5">
                <kbd className="px-1.5 py-[1px] border border-[#DDD3B8] rounded text-[10px] font-mono bg-[#F4F0E5]">
                  Enter
                </kbd>
                to send
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5">
                <kbd className="px-1.5 py-[1px] border border-[#DDD3B8] rounded text-[10px] font-mono bg-[#F4F0E5]">
                  Shift
                </kbd>
                <CornerDownLeft className="w-3 h-3" />
                for newline
              </span>
            </div>

            <button
              onClick={submit}
              disabled={!canSend}
              aria-label="Send"
              className={`group w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                canSend
                  ? "bg-[#C8623F] text-white hover:bg-[#1B1814] hover:scale-105"
                  : "bg-[#E2DAC2] text-[#8B847A]"
              }`}
            >
              <ArrowUp
                className={`w-4 h-4 transition-transform ${canSend ? "group-hover:-translate-y-0.5" : ""}`}
                strokeWidth={2.4}
              />
            </button>
          </div>
        </div>

        <div className="flex justify-center mt-3">
          <span className="dep-label">
            SkyNova may write SQL or query Mongo · always verifiable in the trace
          </span>
        </div>
      </div>
    </div>
  );
}
