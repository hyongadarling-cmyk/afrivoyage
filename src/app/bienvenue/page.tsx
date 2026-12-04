import type { Metadata } from "next";
import { SeenMarker } from "@/components/SeenMarker";
import { WelcomeSlider } from "@/components/WelcomeSlider";

export const metadata: Metadata = {
  title: "Découvrir AfriVoyage — Explorez. Voyagez. Découvrez.",
  description: "Bus, hôtels, restaurants et sorties : réservez votre voyage au Cameroun, simplement.",
};

export default function WelcomePage() {
  return (
    <>
      <SeenMarker />
      <WelcomeSlider />
    </>
  );
}
