"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Msg = { id: number; mine: boolean; body: string; at: string };
const hhmm = (iso: string) => new Date(new Date(iso).getTime() + 3600000).toISOString().slice(11, 16);

export function ChatThread({ conversationId, initial }: { conversationId: number; initial: Msg[] }) {
  const [list, setList] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = useRef(initial.at(-1)?.id ?? 0);

  const merge = useCallback((incoming: Msg[]) => {
    if (!incoming.length) return;
    setList((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))];
      lastId.current = next.at(-1)?.id ?? lastId.current;
      return next;
    });
  }, []);

  /* Nouveaux messages toutes les 6 secondes, seulement quand l'écran est visible */
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const r = await fetch(`/api/messages?conversationId=${conversationId}&after=${lastId.current}`).then((x) => x.json()).catch(() => null);
      if (r?.messages) merge(r.messages);
    }, 6000);
    return () => clearInterval(timer);
  }, [conversationId, merge]);

  useEffect(() => bottom.current?.scrollIntoView({ behavior: "smooth" }), [list.length]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId, body }) });
    const data = (await response.json().catch(() => ({}))) as { message?: Msg; error?: string };
    setBusy(false);
    if (!response.ok || !data.message) return setError(data.error ?? "Message non envoyé.");
    setText("");
    merge([data.message]);
  };

  return (
    <>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {!list.length && <p className="rounded-2xl bg-sand p-4 text-center text-sm text-ink-soft">Posez votre question : disponibilités, tarifs, horaires…</p>}
        {list.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.mine ? "rounded-br-md bg-forest text-white" : "rounded-bl-md bg-white text-ink shadow-sm ring-1 ring-ink/10"}`}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-right text-[10px] ${m.mine ? "text-white/70" : "text-ink-soft"}`}>{hhmm(m.at)}</p>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {error && <p className="px-4 pb-1 text-xs font-bold text-danger">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-ink/10 bg-paper p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Votre message…" className="h-12 min-w-0 flex-1 rounded-full border border-ink/15 bg-white px-4 text-sm" />
        <button disabled={busy || !text.trim()} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange text-ink disabled:opacity-50" aria-label="Envoyer">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
        </button>
      </form>
    </>
  );
}
