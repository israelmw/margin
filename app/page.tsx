import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  CircleDollarSign,
  FileSearch,
  GitBranch,
  GitFork,
  PackageSearch,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { INTEGRATIONS } from "@/lib/commerce/registry";

const GITHUB_URL = "https://github.com/israelmw/margin";

const STEPS = [
  {
    icon: CableIcon,
    title: "Connect your commerce stack",
    body: "Shopify, your ERP, or a CSV. Margin normalizes products, costs, purchasing and sales without assuming one system owns the truth.",
  },
  {
    icon: ScanLine,
    title: "Discover your real costs",
    body: "Supplier invoices, freight, duties and handling are reconciled into landed cost — deterministically, with exact decimal arithmetic.",
  },
  {
    icon: FileSearch,
    title: "Let Margin investigate continuously",
    body: "Durable agents match invoice lines, reconcile purchase orders, detect discrepancies and quantify margin erosion.",
  },
  {
    icon: ShieldCheck,
    title: "Approve corrective actions",
    body: "Margin proposes exact before-and-after changes and waits. Nothing touches your store without authorization for that specific payload.",
  },
  {
    icon: Check,
    title: "Verify the financial results",
    body: "Approved changes are executed, read back from the external system, verified and audited. A follow-up review is scheduled.",
  },
];

function CableIcon(props: React.ComponentProps<typeof GitBranch>) {
  return <GitBranch {...props} />;
}

const STATUS_LABEL: Record<string, { label: string; variant: "lime" | "warn" | "default" | "outline" }> = {
  live: { label: "live", variant: "lime" },
  demo: { label: "demo", variant: "lime" },
  beta: { label: "beta", variant: "warn" },
  awaiting_credentials: { label: "adapter ready", variant: "warn" },
  planned: { label: "planned", variant: "outline" },
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-lime text-sm font-bold text-ink">
              m
            </span>
            <span className="text-sm font-semibold tracking-tight">margin</span>
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-muted md:flex">
            <a href="#how" className="hover:text-text">How it works</a>
            <a href="#architecture" className="hover:text-text">Architecture</a>
            <a href="#eve" className="hover:text-text">Built with eve</a>
            <a href="#integrations" className="hover:text-text">Integrations</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                <GitFork className="h-4 w-4" /> GitHub
              </a>
            </Button>
            <Button size="sm" asChild>
              <Link href="/overview">
                Launch live demo <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-line">
          <div className="grid-bg absolute inset-0 opacity-60" />
          <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-20 md:pb-28 md:pt-28">
            <Badge variant="outline" className="mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" />
              Autonomous commerce profitability infrastructure
            </Badge>
            <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              Your sales are growing.
              <br />
              <span className="text-muted">Are your profits?</span>
            </h1>
            <p className="mt-6 max-w-2xl text-balance text-base leading-relaxed text-muted md:text-lg">
              You work too hard to lose money on every sale. Margin connects your commerce
              platforms, finds the costs eating your profit, and fixes them with your approval.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link href="/overview">
                  Launch live demo <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                  <GitFork className="h-4 w-4" /> View on GitHub
                </a>
              </Button>
            </div>
            <p className="mt-4 text-xs text-faint">
              No registration. No external credentials. An isolated workspace with real agent execution.
            </p>

            <div className="mt-16 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-5 py-3">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <ActivityDot />
                    Live investigation · INV-2401
                  </div>
                  <Badge variant="warn">awaiting approval</Badge>
                </div>
                <div className="space-y-0 p-2">
                  {[
                    ["09:41:02", "Invoice received", "Porto Drinkware Lda. · $1,000.00"],
                    ["09:41:04", "extractInvoiceData", "1 line · 100 units · validated"],
                    ["09:41:06", "reconcileInvoice", "Matched to PO-2401 · no overcharge"],
                    ["09:41:07", "calculateLandedCost", "$1,000 + $300 freight/duty/handling = $13.00/unit"],
                    ["09:41:09", "calculateContributionMargin", "$25.00 price − $24.00 costs = $1.00 (4.0%)"],
                    ["09:41:11", "createActionProposal", "Cost reconciliation + price to $30.27"],
                  ].map(([time, event, detail], index) => (
                    <div key={event} className="flex gap-3 rounded-md px-3 py-2.5 hover:bg-white/[0.03]">
                      <span className="w-16 shrink-0 pt-0.5 font-mono text-[10px] text-faint">{time}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-text">
                          {event}
                          {index === 5 ? <ChevronRight className="ml-1 inline h-3 w-3 text-lime" /> : null}
                        </p>
                        <p className="truncate text-[11px] text-muted">{detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="flex flex-col justify-between p-6">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-faint">
                    Summit Insulated Bottle · NS-BTL-025
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-xs text-muted">Apparent gross margin</p>
                      <p className="mt-1 text-3xl font-semibold tracking-tight text-muted line-through">
                        60.0%
                      </p>
                      <p className="mt-1 text-[11px] text-faint">$25.00 price − $10.00 reported cost</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted">Actual contribution</p>
                      <p className="mt-1 text-3xl font-semibold tracking-tight text-lime">4.0%</p>
                      <p className="mt-1 text-[11px] text-faint">$1.00 per unit after real costs</p>
                    </div>
                  </div>
                </div>
                <div className="mt-6 space-y-2 border-t border-line pt-4 text-xs">
                  <div className="flex justify-between text-muted">
                    <span>Landed acquisition cost</span>
                    <span className="font-mono text-text">$13.00</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Shipping + ads + returns</span>
                    <span className="font-mono text-text">$10.00</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Payment fee (4%)</span>
                    <span className="font-mono text-text">$1.00</span>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 font-medium text-text">
                    <span>Contribution profit</span>
                    <span className="font-mono text-lime">$1.00</span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        <section id="how" className="border-b border-line">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <p className="text-[11px] font-medium uppercase tracking-wider text-lime">The workflow</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight">
              Not another dashboard. An employee that closes the loop.
            </h2>
            <div className="mt-12 grid gap-px overflow-hidden rounded-[var(--radius-md)] border border-line bg-line md:grid-cols-5">
              {STEPS.map((step, index) => (
                <div key={step.title} className="bg-ink-2 p-5">
                  <div className="flex items-center justify-between">
                    <step.icon className="h-4 w-4 text-lime" />
                    <span className="font-mono text-[10px] text-faint">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-sm font-medium">{step.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="architecture" className="border-b border-line bg-ink-2/40">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-lime">
                  One intelligence layer
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight">
                  Shopify-first. ERP-agnostic. Multi-channel.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  Margin does not replace your ERP and does not assume Shopify is always the financial
                  source of truth. Each organization configures which system owns catalog, inventory,
                  purchasing, accounting cost and pricing.
                </p>
                <ul className="mt-6 space-y-3 text-sm">
                  {[
                    "Capability-aware adapters with honest support boundaries",
                    "Explicit cross-platform mappings — never blind SKU matching",
                    "Origin tracking on every synchronized record and mutation",
                    "Circular-sync prevention and idempotent writes",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-muted">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <Card className="p-6">
                <div className="space-y-3">
                  {[
                    { name: "Shopify", role: "Catalog · orders · price", status: "adapter ready" },
                    { name: "Reference ERP", role: "Purchasing · inventory · cost", status: "live in demo" },
                    { name: "Odoo", role: "Vendor bills · valuation", status: "adapter ready" },
                    { name: "CSV / Excel", role: "Products · costs · POs", status: "live" },
                  ].map((row) => (
                    <div key={row.name} className="flex items-center gap-3 rounded-md border border-line bg-ink-3 px-4 py-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white/5">
                        <PackageSearch className="h-4 w-4 text-muted" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{row.name}</p>
                        <p className="text-[11px] text-muted">{row.role}</p>
                      </div>
                      <Badge variant="outline">{row.status}</Badge>
                    </div>
                  ))}
                  <div className="flex items-center justify-center py-1">
                    <ChevronRight className="h-4 w-4 rotate-90 text-faint" />
                  </div>
                  <div className="rounded-md border border-lime/30 bg-lime/5 px-4 py-4 text-center">
                    <p className="text-sm font-semibold text-lime">margin</p>
                    <p className="mt-1 text-[11px] text-muted">
                      Autonomous profit intelligence · durable eve agents · deterministic finance
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        <section id="eve" className="border-b border-line">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-lime">Built with eve</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight">
                  Durable execution is the product.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  Margin's investigation is an eve workflow. It calls typed tools, delegates to
                  specialist subagents, persists intermediate state, and parks while it waits for a
                  human. Approval can take minutes or days; the workflow resumes where it stopped.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  A browser reload is not durability. Margin uses eve's checkpointed execution and
                  native approval primitives, so the wait survives the session, not just the page.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Workflow, title: "Durable workflows", body: "Checkpointed steps and parked approvals." },
                  { icon: ShieldCheck, title: "Native approvals", body: "Exact tool calls gated by human decisions." },
                  { icon: GitBranch, title: "Specialist subagents", body: "Cost, margin and pricing specialists." },
                  { icon: Activity, title: "Schedules", body: "Daily audits and follow-up reviews." },
                  { icon: ReceiptText, title: "Typed tools", body: "Validated inputs, outputs and audit events." },
                  { icon: CircleDollarSign, title: "Deterministic finance", body: "LLMs never do the arithmetic." },
                ].map((item) => (
                  <Card key={item.title} className="p-4">
                    <item.icon className="h-4 w-4 text-lime" />
                    <p className="mt-3 text-sm font-medium">{item.title}</p>
                    <p className="mt-1 text-xs text-muted">{item.body}</p>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="integrations" className="border-b border-line bg-ink-2/40">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <p className="text-[11px] font-medium uppercase tracking-wider text-lime">Integrations</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Honest about what is connected.</h2>
            <p className="mt-3 max-w-2xl text-sm text-muted">
              The public demo runs on a persistent reference ERP and simulated storefront data. Real
              adapters are implemented for Shopify and Odoo; connecting them requires your own
              credentials. Planned providers are extension points, not decorative logos.
            </p>
            <div className="mt-10 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {INTEGRATIONS.filter((integration) => integration.capabilities.length > 0).map((integration) => {
                const status = STATUS_LABEL[integration.status];
                return (
                  <Card key={integration.provider} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{integration.name}</p>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{integration.description}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section>
          <div className="mx-auto max-w-6xl px-6 py-20 text-center">
            <h2 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">
              Know what every product really costs.
              <br />
              <span className="text-lime">Protect every dollar of profit.</span>
            </h2>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/overview">
                  Launch live demo <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                  <GitFork className="h-4 w-4" /> View on GitHub
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-8 text-xs text-faint md:flex-row">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-lime text-[10px] font-bold text-ink">
              m
            </span>
            <span>margin · the autonomous profit engineer</span>
          </div>
          <p>Built with eve for the Builder Challenge. Not endorsed by Vercel, Shopify or any provider.</p>
        </div>
      </footer>
    </div>
  );
}

function ActivityDot() {
  return <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-lime" />;
}