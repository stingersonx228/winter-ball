import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { event } from "@/config/event";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

const title = event.schoolName ? `${event.title} · ${event.schoolName}` : event.title;

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv().NEXT_PUBLIC_SITE_URL),
  title: { default: title, template: `%s · ${event.title}` },
  description: "Регистрация учеников на школьный зимний бал.",
  openGraph: { title, description: "Регистрация учеников на школьный зимний бал.", locale: "ru_RU" },
};

export const viewport: Viewport = {
  themeColor: "#0b1426",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${cormorant.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
