/* Afrivoyage = voyages uniquement (billets, agences, voyageurs). Hôtels, restaurants, offres : masqués.
   Pour les réactiver plus tard : NEXT_PUBLIC_AFRIVOYAGE_PARTNERS=1 dans Vercel. Le code et les données sont conservés. */
export const PARTNERS = process.env.NEXT_PUBLIC_AFRIVOYAGE_PARTNERS === "1";
