import type { Metadata } from "next";
import { SeenMarker } from "@/components/SeenMarker";
import { WelcomeSlider } from "@/components/WelcomeSlider";

export const metadata: Metadata = {
  title: "Découvrir AfriVoyage — Explorez. Voyagez. Découvrez.",
  description: "Réservez votre billet de bus au Cameroun, simplement.",
};

export default function WelcomePage() {
  return (
    <>
      <SeenMarker />
      <WelcomeSlider />
    </>
  );
}
