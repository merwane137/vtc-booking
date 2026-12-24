import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: 'VTC Privé Marseille — Chauffeur privé sur réservation',
  description:
    'Réservez votre chauffeur privé VTC à Marseille : transferts Aéroport Marseille Provence, Gare Saint-Charles et trajets toutes distances.',
  authors: [{ name: 'Merwane Chouiter' }],
  creator: 'Merwane Chouiter',
  openGraph: {
    title: 'VTC Privé Marseille',
    description:
      'Chauffeur privé sur réservation à Marseille. Estimation immédiate et confirmation rapide.',
    url: 'https://vtcprive-marseille.vercel.app',
    siteName: 'VTC Privé Marseille',
    locale: 'fr_FR',
    type: 'website',
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}