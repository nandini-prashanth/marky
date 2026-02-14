import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Marky - Realtime Bookmarks",
  description: "Google OAuth + Supabase realtime bookmark manager",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
