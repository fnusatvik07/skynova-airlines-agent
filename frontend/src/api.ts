import type { ChatResponse } from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

export async function postChat(message: string): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) {
    let detail: { request_id?: string; error?: string } = {};
    try { detail = await res.json(); } catch { /* ignore */ }
    const err = new Error(`HTTP ${res.status}: ${detail.error ?? res.statusText}`);
    (err as any).requestId = detail.request_id;
    throw err;
  }
  return res.json();
}
