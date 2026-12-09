"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Boxes,
  Cable,
  CheckCheck,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/chat", label: "Ask Margin", icon: MessageSquare },
  { href: "/profitability", label: "Profitability", icon: Search },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/findings", label: "Findings", icon: ShieldAlert },
  { href: "/activity", label: "Agent activity", icon: Activity },
  { href: "/approvals", label: "Approvals", icon: CheckCheck },
  { href: "/connections", label: "Connections", icon: Cable },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  orgName,
  isDemo,
  userName,
  role,
}: {
  children: React.ReactNode;
  orgName: string;
  isDemo: boolean;
  userName: string;
  role: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await fetch("/api/demo/start", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-ink-2/60 md:flex">
        <div className="flex h-14 items-center gap-2 border-b border-line px-5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-lime text-sm font-bold text-ink">
              m
            </span>
            <span className="text-sm font-semibold tracking-tight">margin</span>
          </Link>
          {isDemo ? <Badge variant="lime" className="ml-auto">demo</Badge> : null}
        </div>
        <nav className="flex-1 space-y-0.5 p-3">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-active text-text"
                    : "text-muted hover:bg-hover hover:text-text",
                )}
              >
                <item.icon className={cn("h-4 w-4", active ? "text-lime" : "text-faint")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-active text-xs font-medium">
              {userName.slice(0, 1)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{userName}</p>
              <p className="truncate text-[11px] text-faint">{role}</p>
            </div>
            <button onClick={signOut} className="text-faint hover:text-text" title="Leave demo">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-ink/85 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-lime text-sm font-bold text-ink">
              m
            </span>
            <span className="text-sm font-semibold">margin</span>
          </div>
          <div className="hidden items-center gap-2 text-sm text-muted md:flex">
            <Boxes className="h-4 w-4 text-faint" />
            <span className="font-medium text-text">{orgName}</span>
            {isDemo ? <Badge variant="outline">isolated demo workspace</Badge> : null}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Badge variant="lime" className="hidden sm:inline-flex">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-lime" />
              agents active
            </Badge>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line bg-ink-2/95 py-2 backdrop-blur md:hidden">
        {NAV.slice(0, 5).map((item) => {
          const active = pathname === item.href;
          return (
            <Link key={item.href} href={item.href} className={cn("flex flex-col items-center gap-0.5 px-2", active ? "text-lime" : "text-faint")}>
              <item.icon className="h-4 w-4" />
              <span className="text-[9px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}