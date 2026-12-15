import type { Metadata } from "next";
import { env } from "@/env";
import { Cormorant_Garamond, Great_Vibes, Inter, Montserrat, Playfair_Display, Poppins, Yellowtail } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});
const yellowtail = Yellowtail({ subsets: ["latin"], weight: "400", variable: "--font-yellowtail" });
const poppins = Poppins({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-poppins" });
const montserrat = Montserrat({ subsets: ["latin"], weight: "400", variable: "--font-montserrat" });
// Extra fonts for the non-Classic templates (src/templates/themes.ts).
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-playfair" });
const greatVibes = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-great-vibes" });

export const metadata: Metadata = {
  title: "Wedding Invitation",
  metadataBase: new URL(env.SITE_URL),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${cormorant.variable} ${yellowtail.variable} ${poppins.variable} ${montserrat.variable} ${playfair.variable} ${greatVibes.variable}`}>
      <body className="font-sans text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
