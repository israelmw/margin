import { requireSession } from "@/lib/auth/server";
import { ChatConsole } from "@/components/chat-console";
import { PageHeader } from "@/components/ui/misc";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  await requireSession();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ask Margin"
        description="Talk to the same Profit Supervisor that investigates autonomously. Every answer uses live tools and deterministic financial math."
      />
      <ChatConsole />
    </div>
  );
}
