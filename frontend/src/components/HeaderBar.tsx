type Props = { showToolCalls: boolean; onToggle: (next: boolean) => void };

export function HeaderBar({ showToolCalls, onToggle }: Props) {
  return (
    <header className="border-b border-border bg-bg sticky top-0 z-10">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-text">SkyNova Agent</h1>
        <label className="flex items-center gap-2 text-sm text-text-muted cursor-pointer">
          <span>Show reasoning</span>
          <input
            type="checkbox"
            className="accent-accent h-4 w-4"
            checked={showToolCalls}
            onChange={e => onToggle(e.target.checked)}
          />
        </label>
      </div>
    </header>
  );
}
