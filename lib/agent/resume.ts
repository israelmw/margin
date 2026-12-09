import { Client } from "eve/client";
import { emptySessionView, foldEvents, openInteractions } from "eve/events";

const APPROVE = /approve|allow|accept|yes/i;
const REJECT = /deny|reject|decline|no/i;

/**
 * Answers the durable eve approval from the server, so an approval survives the
 * browser being closed or navigated away from. Returns once the answer is
 * accepted, or after a short wait if the interaction is not open yet.
 */
export async function resumeApproval(input: {
  origin: string;
  cookie: string;
  sessionId: string;
  proposalId: string;
  decision: "approved" | "rejected";
}): Promise<{ resumed: boolean; reason?: string }> {
  const client = new Client({
    baseUrl: input.origin,
    headers: { cookie: input.cookie },
  });
  const session = client.sessions.attach(input.sessionId);
  const pattern = input.decision === "approved" ? APPROVE : REJECT;
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    let snapshot;
    try {
      snapshot = await session.snapshot();
    } catch (error) {
      return {
        resumed: false,
        reason: error instanceof Error ? error.message : "Could not read the session",
      };
    }
    const view = foldEvents(emptySessionView(), snapshot.events);
    const match = openInteractions(view).find((candidate) => {
      const callInput = candidate.call?.input as { proposalId?: string } | undefined;
      return callInput?.proposalId === input.proposalId;
    });
    if (match) {
      const options = match.request.options ?? [];
      const option =
        options.find((candidate) => pattern.test(candidate.label)) ??
        (input.decision === "approved" ? options[0] : options[options.length - 1]);
      if (!option) return { resumed: false, reason: "Approval has no matching option" };
      await session.respond([{ interactionId: match.interactionId, optionId: option.id }]);
      return { resumed: true };
    }
    await new Promise((resolve) => setTimeout(resolve, 750));
  }

  return { resumed: false, reason: "Approval interaction is not open yet" };
}
