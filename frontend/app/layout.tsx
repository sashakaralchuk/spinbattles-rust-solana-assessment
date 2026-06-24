import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "SpinBattles Rewards",
  description: "Local reward claim demo for SpinBattles"
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
