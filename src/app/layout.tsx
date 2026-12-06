import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Oswald } from "next/font/google";
import { event } from "@/config/event";
import { getDictionary } from "@/i18n/dictionary";
import { getLocale } from "@/i18n/locale";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

const title = event.theme ? `${event.title}: ${event.theme}` : event.title;

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return {
    metadataBase: new URL(publicEnv().NEXT_PUBLIC_SITE_URL),
    title: { default: title, template: `%s · ${event.title}` },
    description: t.meta.description,
    openGraph: { title, description: t.meta.description, locale: t.intlLocale.replace("-", "_") },
    // Сайт школьного бала с именами учеников: поисковикам он не нужен.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#0c1a31",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const t = getDictionary(await getLocale());
  return (
    <html
      lang={t.htmlLang}
      className={`${cormorant.variable} ${oswald.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
