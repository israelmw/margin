export interface FilmScene {
  id: string;
  title: string;
  narration: string;
  minSeconds: number;
  clip?: string;
}

export const FILM: FilmScene[] = [
  {
    id: "workshop",
    title: "The invoices",
    clip: "01-workshop",
    minSeconds: 8,
    narration:
      "Rodri knows what his shirts cost. Fabric. Buttons. Thread. He has every invoice.",
  },
  {
    id: "notebook",
    title: "The math",
    clip: "02-notebook",
    minSeconds: 7,
    narration: "He sells them for sixty dollars. On paper, he keeps forty-two.",
  },
  {
    id: "packing",
    title: "The work",
    clip: "03-packing",
    minSeconds: 7,
    narration:
      "So he packs every order himself. Because he thinks the hard part is done.",
  },
  {
    id: "hidden-costs",
    title: "What the invoice misses",
    clip: "04-hidden-costs",
    minSeconds: 8,
    narration:
      "But the invoice does not pay the shipping. Or the packaging. Or the returns. Or the fees.",
  },
  {
    id: "night",
    title: "The missing money",
    clip: "05-night",
    minSeconds: 8,
    narration:
      "At the end of the month, the money does not add up. And he cannot see where it went.",
  },
  {
    id: "clarity",
    title: "The investigation",
    clip: "06-clarity",
    minSeconds: 10,
    narration:
      "Margin reads every invoice, every order, every return. It finds the costs that never made it into the price.",
  },
  {
    id: "approval",
    title: "The fix",
    clip: "07-approval",
    minSeconds: 9,
    narration:
      "It shows the exact fix. Rodri approves. Margin updates the systems and checks the result.",
  },
  {
    id: "morning",
    title: "The relief",
    clip: "08-morning",
    minSeconds: 8,
    narration:
      "Now he knows what his work is really worth. And his prices finally protect it.",
  },
  {
    id: "end",
    title: "Margin",
    minSeconds: 7,
    narration:
      "Margin. The autonomous profit engineer. Know what every product really costs.",
  },
];
