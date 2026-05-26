import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LocalBite Agents",
  description: "Agentic AI stack for restaurants running local creator campaigns."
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
