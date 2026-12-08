# Margin — Demo Film Story

Working title: **You did everything right. So why are you losing money?**

Target: 90–100 seconds, 1920×1080, 30fps, English narration with captions.

## Emotional thesis

A merchant does not buy "profit analytics". They buy the relief of knowing their
work is not leaking away. The film starts with effort, shows the quiet loss, and
ends with control. The product is the proof, not the hero. The merchant is the
hero.

## Narrative arc

### 1. The work (0–7s)

Visual: cinematic stockroom. A merchant packs an order. Warm, human, real.

Narration:

> You made the sale. You packed the box. You did everything right.

On-screen: `You did the work.`

### 2. The illusion (7–15s)

Visual: cinematic bottle and receipt. Cut to the real product page: $25 price,
$10 reported cost, 60% gross margin.

Narration:

> The dashboard says fifteen dollars of profit. But the dashboard does not pay
> your freight, your fees, or your supplier.

On-screen: `+$15.00 profit` then `That is not the whole truth.`

### 3. The leak (15–24s)

Visual: cinematic documents arriving on a desk. Cut to the real inbox,
INV-2401.

Narration:

> Then the invoice arrives. Freight. Customs. Local delivery. Piece by piece,
> your margin disappears.

On-screen: `Freight` · `Customs` · `Local delivery` · `Your margin`.

### 4. The investigation (24–35s)

Visual: real eve session. Tool calls in order. Stage rail: Extract, Match,
Reconcile, Calculate.

Narration:

> Margin reads every document, matches every product, and reconciles every cost.
> No guesses. No language-model arithmetic.

On-screen stages: `Extract` → `Match` → `Reconcile` → `Calculate`.

### 5. The truth (35–47s)

Visual: full-screen cost waterfall. $25 price, $13 landed cost, $11 selling
costs, $1 left. 60% reported gross margin becomes 4% contribution margin.

Narration:

> The truth: this twenty-five dollar product leaves you one dollar. Four
> percent. And fourteen more products just got more expensive.

On-screen: `You keep $1.00` · `4.0% contribution margin` · `14 more products
affected`.

### 6. The decision (47–57s)

Visual: real approval center. Exact before/after rows.

Narration:

> Margin does not just bring you bad news. It prepares the exact fix, and waits
> for your decision.

On-screen: `Cost $10.00 → $13.00` · `Price $25.00 → $30.27` · `Nothing changes
without you.`

### 7. The durable wait (57–65s)

Visual: approval, visible browser reload, approval still pending.

Narration:

> The workflow waits. Reload the page. Your decision is still there, bound to
> that exact payload.

On-screen: `Reloaded. Still here.` · `Payload hash`.

### 8. The action (65–76s)

Visual: approval, executed history with read-after-write verification, updated
product price.

Narration:

> Approve, and eve resumes. Margin updates the ERP and the storefront, reads
> both records back, and verifies the result.

On-screen: `Cost updated` · `Price updated` · `Verified` · `$30.27`.

### 9. The relief (76–85s)

Visual: scheduled review. Then the architecture line: Commerce events → Eve
agents → Financial tools → Approval → Execution → Verification.

Narration:

> Then it schedules a review. Because peace of mind is not a report. It is
> knowing the numbers hold.

On-screen: `Follow-up scheduled` · `The numbers hold.`

### 10. Close (85–93s)

Visual: near-black. Margin wordmark, positioning, live URL and GitHub.

Narration:

> Margin. The autonomous profit engineer. Know what every product really costs.
> Protect every dollar of profit.

On-screen: `margin.` · `The autonomous profit engineer.` · `margin.patmos.io` ·
`github.com/israelmw/margin`.

## Audio direction

- Voice: ElevenLabs v4 Rachel via Vercel AI Gateway. Warm, precise, unhurried.
- No music under the first sentence. A quiet original ambient bed may enter
  after the hook and duck under narration.
- Master to approximately -16 LUFS, true peak below -1.5 dBTP.
- Captions burned in and exported as SRT.

## Visual rules

- Geist Sans for UI and captions; Geist Mono for amounts and IDs.
- Near-black surfaces, neutral gray text, one lime accent for the important
  number or state.
- Cinematic B-roll is original and illustrative. Product interactions are real
  recordings of the production deployment.
- No text panels over product footage. Context lives in a solid top bar; captions
  live in a solid bottom bar.
- No all-caps eyebrows, no em dashes, no gradients, no glassmorphism, no emoji.
- Motion explains sequence: a stage advances, a number resolves, a check
  appears. Nothing floats or pulses for decoration.
- Every number shown is derived from the seeded records or the deterministic
  financial engine.
