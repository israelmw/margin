import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

const money = (name: string) => bigint(name, { mode: "number" });

export const organizations = pgTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  baseCurrency: text("base_currency").notNull().default("USD"),
  isDemo: boolean("is_demo").notNull().default(false),
  demoSessionId: text("demo_session_id"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("viewer"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("memberships_org_user_idx").on(t.orgId, t.userId)],
);

export const appSessions = pgTable("app_sessions", {
  id: id(),
  token: text("token").notNull().unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("viewer"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const commerceConnections = pgTable(
  "commerce_connections",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    displayName: text("display_name").notNull(),
    status: text("status").notNull().default("disconnected"),
    isSourceOfTruthFor: jsonb("is_source_of_truth_for").$type<string[]>().notNull().default([]),
    capabilities: jsonb("capabilities").$type<Record<string, boolean>>().notNull().default({}),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    health: jsonb("health").$type<Record<string, unknown>>().notNull().default({}),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("commerce_connections_org_idx").on(t.orgId)],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull().default("active"),
    imageUrl: text("image_url"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("products_org_sku_idx").on(t.orgId, t.sku),
    index("products_org_idx").on(t.orgId),
  ],
);

export const variants = pgTable(
  "variants",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    title: text("title").notNull().default("Default"),
    barcode: text("barcode"),
    currency: text("currency").notNull().default("USD"),
    priceMinor: money("price_minor").notNull().default(0),
    reportedCostMinor: money("reported_cost_minor").notNull().default(0),
    landedCostMinor: money("landed_cost_minor").notNull().default(0),
    weightGrams: integer("weight_grams"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("variants_org_sku_idx").on(t.orgId, t.sku),
    index("variants_product_idx").on(t.productId),
  ],
);

export const externalMappings = pgTable(
  "external_mappings",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    connectionId: text("connection_id").notNull().references(() => commerceConnections.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    internalId: text("internal_id").notNull(),
    externalId: text("external_id").notNull(),
    externalSecondaryId: text("external_secondary_id"),
    externalSku: text("external_sku"),
    confidence: integer("confidence").notNull().default(100),
    isVerified: boolean("is_verified").notNull().default(false),
    origin: text("origin").notNull().default("sync"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("external_mappings_unique_idx").on(
      t.orgId,
      t.connectionId,
      t.entityType,
      t.externalId,
    ),
    index("external_mappings_internal_idx").on(t.orgId, t.entityType, t.internalId),
  ],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email"),
    country: text("country"),
    currency: text("currency").notNull().default("USD"),
    externalId: text("external_id"),
    createdAt: createdAt(),
  },
  (t) => [index("suppliers_org_idx").on(t.orgId)],
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id").references(() => suppliers.id),
    connectionId: text("connection_id").references(() => commerceConnections.id),
    externalId: text("external_id"),
    number: text("number").notNull(),
    status: text("status").notNull().default("open"),
    currency: text("currency").notNull().default("USD"),
    orderedAt: timestamp("ordered_at", { withTimezone: true }),
    expectedAt: timestamp("expected_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("purchase_orders_org_number_idx").on(t.orgId, t.number),
    index("purchase_orders_org_idx").on(t.orgId),
  ],
);

export const purchaseOrderLines = pgTable(
  "purchase_order_lines",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    purchaseOrderId: text("purchase_order_id").notNull().references(() => purchaseOrders.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => variants.id),
    sku: text("sku").notNull(),
    description: text("description"),
    quantity: integer("quantity").notNull(),
    unitCostMinor: money("unit_cost_minor").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("po_lines_po_idx").on(t.purchaseOrderId)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id").references(() => suppliers.id),
    connectionId: text("connection_id").references(() => commerceConnections.id),
    externalId: text("external_id"),
    number: text("number").notNull(),
    status: text("status").notNull().default("received"),
    currency: text("currency").notNull().default("USD"),
    subtotalMinor: money("subtotal_minor").notNull().default(0),
    taxMinor: money("tax_minor").notNull().default(0),
    totalMinor: money("total_minor").notNull().default(0),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    dueDate: timestamp("due_date", { withTimezone: true }),
    source: text("source").notNull().default("upload"),
    fileUrl: text("file_url"),
    contentHash: text("content_hash"),
    extraction: jsonb("extraction").$type<Record<string, unknown>>().notNull().default({}),
    duplicateOfInvoiceId: text("duplicate_of_invoice_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("invoices_org_supplier_number_idx").on(t.orgId, t.supplierId, t.number),
    index("invoices_org_idx").on(t.orgId),
  ],
);

export const invoiceLines = pgTable(
  "invoice_lines",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    invoiceId: text("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => variants.id),
    sku: text("sku"),
    description: text("description").notNull(),
    quantity: integer("quantity").notNull(),
    unitCostMinor: money("unit_cost_minor").notNull(),
    lineTotalMinor: money("line_total_minor").notNull(),
    matchStatus: text("match_status").notNull().default("unmatched"),
    matchConfidence: integer("match_confidence").notNull().default(0),
    purchaseOrderLineId: text("purchase_order_line_id").references(() => purchaseOrderLines.id),
    discrepancy: jsonb("discrepancy").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("invoice_lines_invoice_idx").on(t.invoiceId)],
);

export const acquisitionExpenses = pgTable(
  "acquisition_expenses",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    invoiceId: text("invoice_id").references(() => invoices.id, { onDelete: "cascade" }),
    purchaseOrderId: text("purchase_order_id").references(() => purchaseOrders.id),
    kind: text("kind").notNull(),
    description: text("description"),
    amountMinor: money("amount_minor").notNull(),
    currency: text("currency").notNull().default("USD"),
    recoverableTaxMinor: money("recoverable_tax_minor").notNull().default(0),
    allocationMethod: text("allocation_method").notNull().default("by_quantity"),
    sourceDocumentUrl: text("source_document_url"),
    incurredAt: timestamp("incurred_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("acquisition_expenses_org_idx").on(t.orgId)],
);

export const costAllocations = pgTable(
  "cost_allocations",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    expenseId: text("expense_id").notNull().references(() => acquisitionExpenses.id, { onDelete: "cascade" }),
    variantId: text("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
    allocatedMinor: money("allocated_minor").notNull(),
    method: text("method").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("cost_allocations_expense_idx").on(t.expenseId)],
);

export const costSnapshots = pgTable(
  "cost_snapshots",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    variantId: text("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    unitCostMinor: money("unit_cost_minor").notNull(),
    currency: text("currency").notNull().default("USD"),
    quantity: integer("quantity"),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull().defaultNow(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("cost_snapshots_variant_idx").on(t.orgId, t.variantId, t.effectiveAt)],
);

export const inventoryLocations = pgTable(
  "inventory_locations",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    connectionId: text("connection_id").references(() => commerceConnections.id),
    externalId: text("external_id"),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("warehouse"),
    createdAt: createdAt(),
  },
  (t) => [index("inventory_locations_org_idx").on(t.orgId)],
);

export const inventoryBalances = pgTable(
  "inventory_balances",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    variantId: text("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
    locationId: text("location_id").notNull().references(() => inventoryLocations.id, { onDelete: "cascade" }),
    onHand: integer("on_hand").notNull().default(0),
    available: integer("available").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("inventory_balances_unique_idx").on(t.orgId, t.variantId, t.locationId),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    connectionId: text("connection_id").references(() => commerceConnections.id),
    externalId: text("external_id"),
    number: text("number").notNull(),
    channel: text("channel").notNull().default("online_store"),
    status: text("status").notNull().default("paid"),
    currency: text("currency").notNull().default("USD"),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull(),
    subtotalMinor: money("subtotal_minor").notNull().default(0),
    discountMinor: money("discount_minor").notNull().default(0),
    shippingMinor: money("shipping_minor").notNull().default(0),
    taxMinor: money("tax_minor").notNull().default(0),
    totalMinor: money("total_minor").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("orders_org_number_idx").on(t.orgId, t.number),
    index("orders_org_placed_idx").on(t.orgId, t.placedAt),
  ],
);

export const orderLines = pgTable(
  "order_lines",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => variants.id),
    sku: text("sku").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceMinor: money("unit_price_minor").notNull(),
    unitCostMinor: money("unit_cost_minor").notNull().default(0),
    discountMinor: money("discount_minor").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("order_lines_order_idx").on(t.orderId)],
);

export const refunds = pgTable(
  "refunds",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    externalId: text("external_id"),
    amountMinor: money("amount_minor").notNull(),
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [index("refunds_order_idx").on(t.orderId)],
);

export const channelPrices = pgTable(
  "channel_prices",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    variantId: text("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
    connectionId: text("connection_id").references(() => commerceConnections.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(),
    priceMinor: money("price_minor").notNull(),
    currency: text("currency").notNull().default("USD"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("channel_prices_unique_idx").on(t.orgId, t.variantId, t.channel)],
);

export const variableExpenses = pgTable(
  "variable_expenses",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => variants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    amountMinor: money("amount_minor").notNull().default(0),
    percentBps: integer("percent_bps").notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    source: text("source").notNull().default("policy"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("variable_expenses_variant_idx").on(t.orgId, t.variantId)],
);

export const fxRates = pgTable(
  "fx_rates",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    base: text("base").notNull(),
    quote: text("quote").notNull(),
    rate: text("rate").notNull(),
    asOf: timestamp("as_of", { withTimezone: true }).notNull(),
    source: text("source").notNull().default("manual"),
    createdAt: createdAt(),
  },
  (t) => [index("fx_rates_pair_idx").on(t.orgId, t.base, t.quote, t.asOf)],
);

export const financialPolicies = pgTable("financial_policies", {
  id: id(),
  orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }).unique(),
  targetContributionMarginBps: integer("target_contribution_margin_bps").notNull().default(2000),
  costingMethod: text("costing_method").notNull().default("weighted_average"),
  priceRounding: text("price_rounding").notNull().default("up_to_cents"),
  maxPriceChangeBps: integer("max_price_change_bps").notNull().default(2500),
  minPriceChangeBps: integer("min_price_change_bps").notNull().default(0),
  approvalThresholdMinor: money("approval_threshold_minor").notNull().default(0),
  allowedAutonomousActions: jsonb("allowed_autonomous_actions").$type<string[]>().notNull().default([]),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: updatedAt(),
});

export const marginSnapshots = pgTable(
  "margin_snapshots",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => variants.id, { onDelete: "cascade" }),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    unitsSold: integer("units_sold").notNull().default(0),
    revenueMinor: money("revenue_minor").notNull().default(0),
    cogsMinor: money("cogs_minor").notNull().default(0),
    grossProfitMinor: money("gross_profit_minor").notNull().default(0),
    variableExpensesMinor: money("variable_expenses_minor").notNull().default(0),
    contributionProfitMinor: money("contribution_profit_minor").notNull().default(0),
    grossMarginBps: integer("gross_margin_bps").notNull().default(0),
    contributionMarginBps: integer("contribution_margin_bps").notNull().default(0),
    isEstimated: boolean("is_estimated").notNull().default(true),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("margin_snapshots_org_idx").on(t.orgId, t.variantId, t.periodEnd)],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    sessionId: text("session_id"),
    kind: text("kind").notNull().default("investigation"),
    status: text("status").notNull().default("queued"),
    triggerType: text("trigger_type").notNull().default("manual"),
    triggerRef: text("trigger_ref"),
    title: text("title"),
    summary: text("summary"),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("agent_runs_org_idx").on(t.orgId, t.startedAt)],
);

export const agentEvents = pgTable(
  "agent_events",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    runId: text("run_id").notNull().references(() => agentRuns.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull().default(0),
    type: text("type").notNull(),
    agentName: text("agent_name"),
    toolName: text("tool_name"),
    summary: text("summary").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    durationMs: integer("duration_ms"),
    createdAt: createdAt(),
  },
  (t) => [index("agent_events_run_idx").on(t.runId, t.seq)],
);

export const findings = pgTable(
  "findings",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    runId: text("run_id").references(() => agentRuns.id, { onDelete: "set null" }),
    variantId: text("variant_id").references(() => variants.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    severity: text("severity").notNull().default("medium"),
    confidence: integer("confidence").notNull().default(80),
    title: text("title").notNull(),
    detail: text("detail").notNull(),
    impactMinor: money("impact_minor").notNull().default(0),
    impactCurrency: text("impact_currency").notNull().default("USD"),
    status: text("status").notNull().default("open"),
    evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull().default({}),
    recommendedAction: text("recommended_action"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("findings_org_idx").on(t.orgId, t.status, t.severity)],
);

export const actionProposals = pgTable(
  "action_proposals",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    runId: text("run_id").references(() => agentRuns.id, { onDelete: "set null" }),
    findingId: text("finding_id").references(() => findings.id, { onDelete: "set null" }),
    sessionId: text("session_id"),
    status: text("status").notNull().default("pending"),
    title: text("title").notNull(),
    rationale: text("rationale").notNull(),
    actions: jsonb("actions").$type<unknown[]>().notNull().default([]),
    payloadHash: text("payload_hash").notNull(),
    beforeAfter: jsonb("before_after").$type<Record<string, unknown>>().notNull().default({}),
    impactMinor: money("impact_minor").notNull().default(0),
    impactCurrency: text("impact_currency").notNull().default("USD"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("action_proposals_org_idx").on(t.orgId, t.status)],
);

export const approvals = pgTable(
  "approvals",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    proposalId: text("proposal_id").notNull().references(() => actionProposals.id, { onDelete: "cascade" }),
    approverId: text("approver_id").references(() => users.id),
    decision: text("decision").notNull(),
    reason: text("reason"),
    payloadHash: text("payload_hash").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("approvals_proposal_idx").on(t.proposalId)],
);

export const actionExecutions = pgTable(
  "action_executions",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    proposalId: text("proposal_id").notNull().references(() => actionProposals.id, { onDelete: "cascade" }),
    actionIndex: integer("action_index").notNull(),
    connectionId: text("connection_id").references(() => commerceConnections.id),
    operation: text("operation").notNull(),
    request: jsonb("request").$type<Record<string, unknown>>().notNull().default({}),
    response: jsonb("response").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("pending"),
    externalId: text("external_id"),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("action_executions_proposal_idx").on(t.proposalId)],
);

export const verificationResults = pgTable(
  "verification_results",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    executionId: text("execution_id").references(() => actionExecutions.id, { onDelete: "cascade" }),
    proposalId: text("proposal_id").references(() => actionProposals.id, { onDelete: "cascade" }),
    check: text("check").notNull(),
    expected: jsonb("expected").$type<Record<string, unknown>>().notNull().default({}),
    actual: jsonb("actual").$type<Record<string, unknown>>().notNull().default({}),
    passed: boolean("passed").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("verification_results_proposal_idx").on(t.proposalId)],
);

export const scheduledReviews = pgTable(
  "scheduled_reviews",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    runId: text("run_id").references(() => agentRuns.id, { onDelete: "set null" }),
    variantId: text("variant_id").references(() => variants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("profitability_review"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("scheduled"),
    note: text("note"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("scheduled_reviews_org_due_idx").on(t.orgId, t.status, t.dueAt)],
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("audit_events_org_idx").on(t.orgId, t.createdAt)],
);

export const webhookReceipts = pgTable(
  "webhook_receipts",
  {
    id: id(),
    orgId: text("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalId: text("external_id"),
    topic: text("topic").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    signatureValid: boolean("signature_valid").notNull().default(false),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("webhook_receipts_provider_idx").on(t.provider, t.externalId)],
);

export const syncCheckpoints = pgTable(
  "sync_checkpoints",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    connectionId: text("connection_id").notNull().references(() => commerceConnections.id, { onDelete: "cascade" }),
    resource: text("resource").notNull(),
    cursor: text("cursor"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).notNull().defaultNow(),
    stats: jsonb("stats").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [uniqueIndex("sync_checkpoints_unique_idx").on(t.orgId, t.connectionId, t.resource)],
);

export const csvImports = pgTable(
  "csv_imports",
  {
    id: id(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    status: text("status").notNull().default("preview"),
    mapping: jsonb("mapping").$type<Record<string, string>>().notNull().default({}),
    stats: jsonb("stats").$type<Record<string, unknown>>().notNull().default({}),
    errors: jsonb("errors").$type<unknown[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index("csv_imports_org_idx").on(t.orgId)],
);

export type Organization = typeof organizations.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Variant = typeof variants.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type InvoiceLine = typeof invoiceLines.$inferSelect;
export type Finding = typeof findings.$inferSelect;
export type ActionProposal = typeof actionProposals.$inferSelect;
export type AgentRun = typeof agentRuns.$inferSelect;
export type AgentEvent = typeof agentEvents.$inferSelect;
export type CommerceConnection = typeof commerceConnections.$inferSelect;
export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type MarginSnapshot = typeof marginSnapshots.$inferSelect;
export type FinancialPolicy = typeof financialPolicies.$inferSelect;

export const schema = {
  organizations,
  users,
  memberships,
  appSessions,
  commerceConnections,
  products,
  variants,
  externalMappings,
  suppliers,
  purchaseOrders,
  purchaseOrderLines,
  invoices,
  invoiceLines,
  acquisitionExpenses,
  costAllocations,
  costSnapshots,
  inventoryLocations,
  inventoryBalances,
  orders,
  orderLines,
  refunds,
  channelPrices,
  variableExpenses,
  fxRates,
  financialPolicies,
  marginSnapshots,
  agentRuns,
  agentEvents,
  findings,
  actionProposals,
  approvals,
  actionExecutions,
  verificationResults,
  scheduledReviews,
  auditEvents,
  webhookReceipts,
  syncCheckpoints,
  csvImports,
};

export type Schema = typeof schema;

export const migrationsTable = sql`__drizzle_migrations`;