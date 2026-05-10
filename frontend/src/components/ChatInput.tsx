import { useState, useRef, useEffect, KeyboardEvent } from "react";

type Props = {
  onSend: (text: string) => void;
  disabled?: boolean;
  initialValue?: string;
};

export function ChatInput({ onSend, disabled, initialValue = "" }: Props) {
  const [text, setText] = useState(initialValue);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialValue) setText(initialValue);
  }, [initialValue]);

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

  return (
    <div className="border-t border-border bg-bg sticky bottom-0">
      <div className="max-w-3xl mx-auto p-4 flex gap-2 items-end">
        <textarea
          ref={ref}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask SkyNova…"
          rows={2}
          className="flex-1 rounded-md border border-border bg-surface p-3 text-text outline-none focus:border-accent"
          disabled={disabled}
        />
        <button
          onClick={submit}
          disabled={disabled || !text.trim()}
          className="rounded-md bg-accent text-white px-4 py-3 disabled:opacity-50 hover:opacity-90"
        >
          Send
        </button>
      </div>
    </div>
  );
}
