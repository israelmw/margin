import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(
      process.env.NEXT_PUBLIC_APP_URL ?? "https://margin.patmos.io",
    ),
  title: {
    default: "margin — The autonomous profit engineer",
    template: "%s · margin",
  },
  description:
    "Margin connects your commerce platforms, reconciles your real costs, and protects your margins with durable autonomous agents.",
  keywords: [
    "commerce profitability",
    "Shopify",
    "ERP",
    "landed cost",
    "contribution margin",
    "eve",
    "autonomous agents",
  ],
  openGraph: {
    title: "margin — Your sales are growing. Are your profits?",
    description:
      "An autonomous profit engineer that reconciles supplier invoices, calculates real product costs, detects profit leaks and verifies corrective actions.",
    type: "website",
    siteName: "margin",
  },
  twitter: {
    card: "summary_large_image",
    title: "margin — The autonomous profit engineer",
    description: "Know what every product really costs. Protect every dollar of profit.",
  },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `
try {
  var stored = localStorage.getItem("margin-theme");
  if (stored === "dark" || stored === "light") {
    document.documentElement.dataset.theme = stored;
  } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
    document.documentElement.dataset.theme = "dark";
  }
} catch (e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-ink font-sans text-text antialiased">{children}</body>
    </html>
  );
}