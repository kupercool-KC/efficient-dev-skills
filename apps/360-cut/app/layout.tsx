import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "360 cut",
  description: "רואים את התספורת לפני שחותכים",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e0e10" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <header className="topbar">
          <a href="/" className="brand">
            360<span>cut</span>
          </a>
        </header>
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}
