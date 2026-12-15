import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import "./globals.css";

const heebo = Heebo({ subsets: ["hebrew", "latin"], display: "swap", variable: "--font" });

export const metadata: Metadata = {
  title: "360 cut · רואים את התספורת לפני שחותכים",
  description: "הלקוח רואה את התספורת על הראש שלו מכל זווית ומאשר. הספר מקבל מספרי מכונה לכל אזור. בלי הפתעות.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0c0c0e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={heebo.variable}>
      <body>{children}</body>
    </html>
  );
}
