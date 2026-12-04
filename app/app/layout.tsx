import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/lib/providers";
import { CapBanner } from "./cap-banner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Open Tab - Agentic Family Payments",
  description: "A household agent that buys what a family needs, on rules they set, paid in USDC.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${inter.className} min-h-full flex flex-col`}>
        <CapBanner />
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
