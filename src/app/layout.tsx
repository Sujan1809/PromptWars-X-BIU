import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FindPulse AI — Campus Lost & Found Agent Network",
  description:
    "Gemini-powered multimodal Lost & Found MVP with privacy redaction, spatio-temporal matching, interactive ownership verification, and digital claim passes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
