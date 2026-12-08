"use client";

import { useMemo, useRef, useState } from "react";
import { useEveAgent } from "eve/react";
import ReactMarkdown from "react-markdown";
import { ArrowUp, Bot, Loader2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "Which products are losing margin?",
  "Why is NS-BTL-025 only making $1?",
  "What should I fix first?",
];

export function ChatConsole() {
  const agent = useEveAgent({ prewarm: true });
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const messages = useMemo(
    () => agent.messages.flatMap((message) => message.parts.map((part) => ({ part, role: message.role }))),
    [agent.messages],
  );
  const empty = messages.length === 0;

  async function send(text: string) {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    setInput("");
    try {
      await agent.send(value);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <Card className="flex h-[calc(100vh-12rem)] min-h-[560px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Bot className="h-4 w-4 text-lime" />
          <span>Margin Profit Supervisor</span>
          <span className="text-faint">· eve session</span>
        </div>
        <Badge variant={agent.status === "idle" ? "lime" : "warn"}>
          {agent.status === "busy" ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" /> working
            </>
          ) : agent.status === "resuming" ? (
            "reconnecting"
          ) : (
            "ready"
          )}
        </Badge>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-5 scrollbar-thin">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Ask about your profit</h2>
              <p className="mt-1 max-w-md text-sm text-muted">
                Margin investigates your products, invoices and margins with the same tools it uses
                autonomously. It never guesses the arithmetic.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => send(suggestion)}
                  className="rounded-md border border-line bg-white/4 px-3 py-2 text-xs text-muted transition-colors hover:border-lime/40 hover:text-text"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map(({ part, role }, index) => {
          if (part.type === "text") {
            return (
              <div
                key={index}
                className={cn(
                  "max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed",
                  role === "user"
                    ? "ml-auto bg-white/8 text-text"
                    : "border border-line bg-ink-3/60 text-text",
                )}
              >
                {role === "user" ? (
                  part.text
                ) : (
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      strong: ({ children }) => <strong className="font-semibold text-text">{children}</strong>,
                      table: ({ children }) => (
                        <div className="my-2 overflow-x-auto">
                          <table className="w-full border-collapse text-xs">{children}</table>
                        </div>
                      ),
                      th: ({ children }) => (
                        <th className="border-b border-line px-2 py-1.5 text-left font-medium text-muted">
                          {children}
                        </th>
                      ),
                      td: ({ children }) => (
                        <td className="border-b border-line/60 px-2 py-1.5 font-mono text-xs">
                          {children}
                        </td>
                      ),
                      ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
                      li: ({ children }) => <li>{children}</li>,
                    }}
                  >
                    {part.text}
                  </ReactMarkdown>
                )}
              </div>
            );
          }
          if (part.type === "tool") {
            const done = part.state === "completed";
            const failed = part.state === "failed" || part.state === "rejected";
            return (
              <div
                key={index}
                className="flex max-w-[82%] items-center gap-2 rounded-md border border-line bg-ink-3/40 px-3 py-2 text-[11px] text-muted"
              >
                {part.state === "running" || part.state === "streaming" ? (
                  <Loader2 className="h-3 w-3 animate-spin text-lime" />
                ) : (
                  <Wrench className={cn("h-3 w-3", failed ? "text-danger" : done ? "text-lime" : "text-faint")} />
                )}
                <span className="font-medium text-text">{part.label ?? part.name}</span>
                <span className="text-faint">{part.state}</span>
              </div>
            );
          }
          return null;
        })}
        {agent.status === "busy" ? (
          <div className="flex items-center gap-2 text-xs text-faint">
            <Loader2 className="h-3 w-3 animate-spin" /> Margin is investigating…
          </div>
        ) : null}
      </div>

      <form
        className="border-t border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
      >
        <div className="flex items-end gap-2 rounded-lg border border-line bg-ink-3/60 p-2 focus-within:border-lime/40">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            placeholder="Ask about a product, invoice or margin…"
            className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-text outline-none placeholder:text-faint"
          />
          <Button type="submit" size="icon" disabled={!input.trim() || sending} aria-label="Send message">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </Button>
        </div>
        <p className="mt-2 text-[10px] text-faint">
          Read-only questions use live tools. Financial mutations still require an exact approval.
        </p>
      </form>
    </Card>
  );
}
