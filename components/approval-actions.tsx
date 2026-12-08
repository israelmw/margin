"use client";

import { useMemo, useState } from "react";
import { useEveAgent } from "eve/react";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function optionFor(options: readonly { id: string; label: string }[] | undefined, kind: "approve" | "reject") {
  if (!options?.length) return undefined;
  const pattern = kind === "approve" ? /approve|allow|accept|yes/i : /deny|reject|decline|no/i;
  return options.find((option) => pattern.test(option.label)) ?? (kind === "approve" ? options[0] : options[options.length - 1]);
}

export function ApprovalActions({
  proposalId,
  sessionId,
}: {
  proposalId: string;
  sessionId: string | null;
}) {
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const agent = useEveAgent({
    initialSession: sessionId ? { sessionId, streamIndex: 0 } : undefined,
    resume: Boolean(sessionId),
  });

  const pending = useMemo(() => {
    for (const message of agent.messages) {
      for (const part of message.parts) {
        if (part.type !== "tool" || part.name !== "executeApprovedPlan") continue;
        if (part.interaction?.status !== "open") continue;
        const input = part.interaction.call?.input as { proposalId?: string } | undefined;
        if (input?.proposalId === proposalId) return part.interaction;
      }
    }
    return null;
  }, [agent.messages, proposalId]);

  async function decide(decision: "approve" | "reject") {
    setLoading(decision);
    setMessage(null);
    try {
      const response = await fetch(`/api/proposals/${proposalId}/decide`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!response.ok && response.status !== 409) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? "Decision failed");
      }
      if (!pending) {
        setMessage(
          decision === "approve"
            ? "Decision recorded. The agent has not reached the approval step yet; keep this page open and it will resume when ready."
            : "Rejection recorded.",
        );
        return;
      }
      const option = optionFor(pending.request.options, decision);
      if (!option) throw new Error("No approval option available");
      await agent.respond([{ interactionId: pending.interactionId, optionId: option.id }]);
      setMessage(decision === "approve" ? "Approved. The durable workflow is resuming." : "Rejected.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Decision failed");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decide("approve")} disabled={loading !== null}>
          {loading === "approve" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Approve exact actions
        </Button>
        <Button size="sm" variant="destructive" onClick={() => decide("reject")} disabled={loading !== null}>
          {loading === "reject" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
          Reject
        </Button>
      </div>
      <p className="text-[10px] text-faint">
        {pending
          ? "The agent is paused on this exact payload."
          : agent.status === "resuming"
            ? "Reconnecting to the durable session…"
            : "Waiting for the agent to reach the approval step. The decision will be recorded now and applied when it arrives."}
      </p>
      {message ? <p className="text-[11px] text-muted">{message}</p> : null}
    </div>
  );
}