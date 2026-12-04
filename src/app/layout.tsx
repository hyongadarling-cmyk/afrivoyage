import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { InstallBanner, ServiceWorker } from "@/components/InstallApp";

export const maxDuration = 60;

export const metadata: Metadata = {
  title: "AfriVoyage — Réservez, payez et voyagez en bus au Cameroun",
  description:
    "AfriVoyage digitalise les agences de voyage africaines : recherche de trajets, choix du siège par zone, paiement Mobile Money sécurisé, billet QR, score de sécurité prédictif et AfriVoyage IA.",
  keywords: [
    "bus Cameroun",
    "réservation trajet Douala Yaoundé",
    "Mobile Money MTN Orange",
    "billet QR",
    "agences de voyage Afrique",
    "score sécurité",
  ],
  openGraph: {
    title: "AfriVoyage — le bus africain, enfin maîtrisé",
    description:
      "Réservez depuis chez vous, payez en Mobile Money, recevez votre QR code par SMS même sans internet.",
    type: "website",
    locale: "fr_CM",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b4dbb",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="icon" href="/icons/icon-192.png?v=2" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png?v=2" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="AfriVoyage" />
        <meta name="application-name" content="AfriVoyage" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="noise min-h-screen bg-sand font-sans text-ink antialiased">
        <ServiceWorker />
        <SiteHeader />
        <main className="relative">{children}</main>
        <InstallBanner />
        <SiteFooter />
        <div className="h-20 lg:hidden" aria-hidden />
      </body>
    </html>
  );
}
