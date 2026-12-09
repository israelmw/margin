"use client";

import { useMemo, useState } from "react";
import { useEveAgent } from "eve/react";
import { Bot, Check, Loader2, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface AgentConsoleProps {
  sessionId: string;
  onActivity?: () => void;
}

function optionFor(options: readonly { id: string; label: string }[] | undefined, kind: "approve" | "reject") {
  if (!options?.length) return undefined;
  const pattern = kind === "approve" ? /approve|allow|accept|yes/i : /deny|reject|decline|no/i;
  return options.find((option) => pattern.test(option.label)) ?? (kind === "approve" ? options[0] : options[options.length - 1]);
}

export function AgentConsole({ sessionId, onActivity }: AgentConsoleProps) {
  const agent = useEveAgent({
    initialSession: { sessionId, streamIndex: 0 },
    resume: true,
    followAgents: true,
    onFinish: () => onActivity?.(),
  });
  const [deciding, setDeciding] = useState<string | null>(null);

  const parts = useMemo(
    () => agent.messages.flatMap((message) => message.parts.map((part) => ({ part, role: message.role }))),
    [agent.messages],
  );

  async function decide(proposalId: string, interactionId: string, decision: "approve" | "reject", options: readonly { id: string; label: string }[] | undefined) {
    setDeciding(proposalId);
    try {
      const response = await fetch(`/api/proposals/${proposalId}/decide`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok && response.status !== 409) {
        throw new Error(body.error ?? "Decision failed");
      }
      if (!body.resumed) {
        // The server could not reach the interaction yet; answer from this tab as a fallback.
        const option = optionFor(options, decision);
        if (option) await agent.respond([{ interactionId, optionId: option.id }]);
      }
      onActivity?.();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Decision failed");
    } finally {
      setDeciding(null);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Bot className="h-4 w-4 text-lime" />
          <span className="font-mono">{sessionId}</span>
        </div>
        <div className="flex items-center gap-2">
          {agent.status === "resuming" ? (
            <Badge variant="default">
              <Loader2 className="h-3 w-3 animate-spin" /> resuming durable session
            </Badge>
          ) : agent.status === "busy" ? (
            <Badge variant="warn">
              <Loader2 className="h-3 w-3 animate-spin" /> working
            </Badge>
          ) : (
            <Badge variant="lime">connected</Badge>
          )}
        </div>
      </div>
      <div className="max-h-[560px] space-y-3 overflow-y-auto p-5 scrollbar-thin">
        {parts.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted">
            Waiting for the agent to start. This view reconnects to the durable session after reloads.
          </p>
        ) : null}
        {parts.map(({ part, role }, index) => {
          if (part.type === "text") {
            if (role === "user") {
              return (
                <div key={index} className="ml-auto max-w-[85%] rounded-md bg-hover px-3 py-2 text-xs text-muted">
                  {part.text}
                </div>
              );
            }
            return (
              <div key={index} className="max-w-[90%] text-xs leading-relaxed text-text">
                {part.text}
              </div>
            );
          }
          if (part.type === "reasoning") return null;
          if (part.type === "tool") {
            const interaction = part.interaction;
            const input = (interaction?.call?.input ?? part.input) as
              | { proposalId?: string; payloadHash?: string }
              | undefined;
            const isApproval =
              part.name === "executeApprovedPlan" &&
              interaction?.status === "open" &&
              input?.proposalId;
            return (
              <div key={index} className="rounded-md border border-line bg-ink-3/60 p-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      part.state === "completed"
                        ? "bg-lime"
                        : part.state === "failed" || part.state === "rejected"
                          ? "bg-danger"
                          : "bg-warn pulse-dot"
                    }`}
                  />
                  <span className="font-mono text-[11px] text-text">{part.name}</span>
                  <Badge variant="outline" className="ml-auto">
                    {part.state}
                  </Badge>
                </div>
                {part.label && part.label !== part.name ? (
                  <p className="mt-1.5 text-[11px] text-muted">{part.label}</p>
                ) : null}
                {isApproval ? (
                  <div className="mt-3 space-y-3 rounded-md border border-warn/30 bg-warn/5 p-3">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                      <div>
                        <p className="text-xs font-medium text-warn">Human approval required</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          The agent is durably paused. Approve the exact payload to resume execution, or
                          reject it. Reloading this page will not lose the pending decision.
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-faint">
                          proposal {input?.proposalId} · hash {input?.payloadHash?.slice(0, 16)}…
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={deciding === input?.proposalId}
                        onClick={() =>
                          decide(input!.proposalId!, interaction!.interactionId, "approve", interaction!.request.options)
                        }
                      >
                        {deciding === input?.proposalId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Approve exact actions
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={deciding === input?.proposalId}
                        onClick={() =>
                          decide(input!.proposalId!, interaction!.interactionId, "reject", interaction!.request.options)
                        }
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          }
          return null;
        })}
        {agent.error ? (
          <p className="rounded-md border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
            {agent.error.message}
          </p>
        ) : null}
      </div>
    </Card>
  );
}