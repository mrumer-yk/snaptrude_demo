import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snaptrude Firm Onboarding Copilot",
  description: "Agentic AI onboarding copilot for architecture firms adopting Snaptrude."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
