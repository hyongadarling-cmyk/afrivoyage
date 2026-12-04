import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AfriVoyage — bus, hôtels, repas & événements au Cameroun",
    short_name: "AfriVoyage",
    description:
      "Réservez vos trajets en bus, choisissez votre siège par zone, payez en Mobile Money, recevez votre QR par SMS. Hôtels, restaurants des arrêts et événements payés dans la même application.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "browser"],
    orientation: "portrait-primary",
    background_color: "#eef4ff",
    theme_color: "#0b4dbb",
    categories: ["travel", "navigation", "business"],
    lang: "fr",
    dir: "ltr",
    shortcuts: [
      { name: "Rechercher un trajet", url: "/recherche", description: "Comparer les départs de bus" },
      { name: "Mes billets", url: "/mes-voyages", description: "QR codes et réservations" },
      { name: "AfriVoyage IA", url: "/assistant", description: "Conseillère de voyage" },
      { name: "Console agence", url: "/agence", description: "Tableau de bord agence" },
      { name: "Hôtels & événements", url: "/hotels", description: "Partenaires à destination" },
    ],
    icons: [
      { src: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
    ],
  };
}
