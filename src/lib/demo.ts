/* Mode démonstration : désactivé par défaut. Pour des tests, définir NEXT_PUBLIC_AFRIVOYAGE_DEMO=1 dans Vercel.
   Activé, il autorise la connexion sociale et SMS simulées, les paiements simulés et les comptes de démonstration. */
export const DEMO = process.env.NEXT_PUBLIC_AFRIVOYAGE_DEMO === "1";
