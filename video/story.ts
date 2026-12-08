export interface StoryScene {
  id: string;
  title: string;
  narration: string;
  minSeconds: number;
  visual: string;
}

export const STORY: StoryScene[] = [
  {
    id: "work",
    title: "The work",
    minSeconds: 7,
    visual: "Cinematic stockroom: a merchant packing an order. Text: You did the work.",
    narration:
      "You made the sale. You packed the box. You did everything right.",
  },
  {
    id: "illusion",
    title: "The illusion",
    minSeconds: 8,
    visual: "Cinematic bottle and receipt, then the real product page. Text: +$15.00 profit.",
    narration:
      "The dashboard says fifteen dollars of profit. But the dashboard does not pay your freight, your fees, or your supplier.",
  },
  {
    id: "leak",
    title: "The leak",
    minSeconds: 9,
    visual: "Cinematic documents arriving, then the real inbox on INV-2401.",
    narration:
      "Then the invoice arrives. Freight. Customs. Local delivery. Piece by piece, your margin disappears.",
  },
  {
    id: "investigation",
    title: "The investigation",
    minSeconds: 11,
    visual: "Real eve session with a stage rail: extract, match, reconcile, calculate.",
    narration:
      "Margin reads every document, matches every product, and reconciles every cost. No guesses. No language-model arithmetic.",
  },
  {
    id: "truth",
    title: "The truth",
    minSeconds: 12,
    visual: "Full-screen cost waterfall: $25 price, $13 landed cost, $11 selling costs, $1 left.",
    narration:
      "The truth: this twenty-five dollar product leaves you one dollar. Four percent. And fourteen more products just got more expensive.",
  },
  {
    id: "decision",
    title: "The decision",
    minSeconds: 10,
    visual: "Real approval center with exact cost and price changes.",
    narration:
      "Margin does not just bring you bad news. It prepares the exact fix, and waits for your decision.",
  },
  {
    id: "durable-wait",
    title: "The durable wait",
    minSeconds: 8,
    visual: "Approval, browser reload, approval still pending.",
    narration:
      "The workflow waits. Reload the page. Your decision is still there, bound to that exact payload.",
  },
  {
    id: "execution",
    title: "The action",
    minSeconds: 11,
    visual: "Approval, executed history with verification, then the updated product price.",
    narration:
      "Approve, and eve resumes. Margin updates the ERP and the storefront, reads both records back, and verifies the result.",
  },
  {
    id: "relief",
    title: "The relief",
    minSeconds: 9,
    visual: "Scheduled review and the architecture line.",
    narration:
      "Then it schedules a review. Because peace of mind is not a report. It is knowing the numbers hold.",
  },
  {
    id: "close",
    title: "Close",
    minSeconds: 8,
    visual: "Margin wordmark, positioning, live URL and GitHub.",
    narration:
      "Margin. The autonomous profit engineer. Know what every product really costs. Protect every dollar of profit.",
  },
];
