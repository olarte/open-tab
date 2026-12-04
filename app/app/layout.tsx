import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/lib/providers";
import { config } from "@/lib/config";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Open Tab - Agentic Family Payments",
  description: "A household agent that buys what a family needs, on rules they set, paid in USDC.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${inter.className} min-h-full flex flex-col`}>
        <p className="bg-amber-100 text-amber-950 text-center text-xs px-3 py-2">
          Sepolia testnet demo. Test funds only. Not a real loan or an insurance policy. Each payment is capped at ${config.limits.maxPaymentUsdc}.
        </p>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
