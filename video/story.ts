export interface StoryScene {
  id: string;
  title: string;
  narration: string;
  minSeconds: number;
  visual: string;
}

export const STORY: StoryScene[] = [
  {
    id: "hook",
    title: "The math every merchant does",
    minSeconds: 1.6,
    visual: "Bold receipt math: $25 - $10 = $15.",
    narration: "You sell it for twenty-five. It costs you ten.",
  },
  {
    id: "doubt",
    title: "The doubt",
    minSeconds: 1.6,
    visual: "The same math, with the answer questioned.",
    narration: "So you keep fifteen. Right?",
  },
  {
    id: "chat",
    title: "Ask Margin",
    minSeconds: 3.2,
    visual: "Real eve chat: a merchant asks which products are losing margin.",
    narration: "Ask Margin what you really keep.",
  },
  {
    id: "investigation",
    title: "The investigation",
    minSeconds: 2.4,
    visual: "Real eve tool calls: invoice, product matching, landed cost.",
    narration: "It reads the invoice, the freight, the fees.",
  },
  {
    id: "truth",
    title: "The answer",
    minSeconds: 2.4,
    visual: "Full-screen answer: $1.00 and 4% contribution margin.",
    narration: "One dollar. Four percent.",
  },
  {
    id: "decision",
    title: "The exact fix",
    minSeconds: 2.4,
    visual: "Real approval: cost $10 to $13, price $25 to $30.27.",
    narration: "Not a report. An exact fix.",
  },
  {
    id: "approval",
    title: "Your OK",
    minSeconds: 2,
    visual: "The durable approval survives a reload.",
    narration: "Nothing changes without your OK.",
  },
  {
    id: "execution",
    title: "Verified execution",
    minSeconds: 2.4,
    visual: "Executed actions and read-after-write verification.",
    narration: "Approve. Update. Verify.",
  },
  {
    id: "follow-up",
    title: "The follow-up",
    minSeconds: 2,
    visual: "Scheduled profitability review.",
    narration: "Then it makes sure the numbers hold.",
  },
  {
    id: "connections",
    title: "Shopify-ready",
    minSeconds: 2.4,
    visual: "Connections screen: real Shopify adapter ready for credentials.",
    narration: "Shopify-ready. ERP-agnostic.",
  },
  {
    id: "close",
    title: "Close",
    minSeconds: 3,
    visual: "Margin wordmark, CTA and honest demo note.",
    narration: "Margin. Know what every product really costs.",
  },
];
