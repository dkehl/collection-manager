import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Collection Manager",
  description: "Personal media collection manager",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="border-b border-zinc-200 px-4 py-3">
          <nav className="mx-auto flex max-w-5xl gap-5">
            <Link href="/" className="font-semibold hover:underline">
              Home
            </Link>
            <Link href="/diagnostics" className="hover:underline">
              Diagnostics
            </Link>
          </nav>
        </header>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
