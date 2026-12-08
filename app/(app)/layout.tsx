import { getCurrentSession } from "@/lib/auth/server";
import { AppShell } from "@/components/app-shell";
import { DemoGate } from "@/components/demo-gate";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentSession();
  if (!session) return <DemoGate />;
  return (
    <AppShell
      orgName={session.orgName}
      isDemo={session.isDemo}
      userName={session.name}
      role={session.role}
    >
      {children}
    </AppShell>
  );
}