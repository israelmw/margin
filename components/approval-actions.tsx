"use client";

import { useEffect, useMemo, useState } from "react";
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
  const [queuedDecision, setQueuedDecision] = useState<"approve" | "reject" | null>(null);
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

  useEffect(() => {
    if (!queuedDecision || !pending) return;
    const option = optionFor(pending.request.options, queuedDecision);
    if (!option) return;
    let cancelled = false;
    agent
      .respond([{ interactionId: pending.interactionId, optionId: option.id }])
      .then(() => {
        if (cancelled) return;
        setMessage(
          queuedDecision === "approve"
            ? "Approved. The durable workflow is resuming."
            : "Rejected. The durable workflow will stop.",
        );
        setQueuedDecision(null);
      })
      .catch((error) => {
        if (cancelled) return;
        setMessage(error instanceof Error ? error.message : "Could not resume the workflow");
        setQueuedDecision(null);
      });
    return () => {
      cancelled = true;
    };
  }, [agent, pending, queuedDecision]);

  async function decide(decision: "approve" | "reject") {
    setLoading(decision);
    setMessage(null);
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
      if (body.resumed) {
        setMessage(
          decision === "approve"
            ? "Approved. The durable workflow resumed on the server."
            : "Rejected. The durable workflow will stop.",
        );
        return;
      }
      if (!pending) {
        setQueuedDecision(decision);
        setMessage(
          decision === "approve"
            ? "Decision recorded. Keep this page open; the workflow will resume as soon as the approval step reconnects."
            : "Rejection recorded. Keep this page open while the workflow stops.",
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