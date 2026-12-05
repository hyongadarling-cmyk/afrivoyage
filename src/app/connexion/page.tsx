import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForms } from "@/components/AuthForms";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connexion — AfriVoyage",
  description: "Connectez-vous ou créez un compte voyageur / agence partenaire AfriVoyage.",
};

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const user = await currentUser();
  const next = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  if (user) redirect(user.role === "agency" ? "/agence" : user.role === "admin" ? "/admin" : next ?? "/mes-voyages");
  const mode = Array.isArray(sp.mode) ? sp.mode[0] : sp.mode;

  return (
    <div>
      <style>{"@media (max-width:1023px){header.sticky{display:none}}"}</style>
      <div className="rounded-b-[2rem] bg-gradient-to-br from-forest to-moss px-6 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))] text-white lg:hidden">
        <a href="/" className="flex items-center gap-2 font-display text-xl font-extrabold">
          <img src="/icons/logo-96.png?v=2" alt="" width={40} height={40} className="h-10 w-10 rounded-xl" />
          <span>Afri<span className="text-orange">voyage</span></span>
        </a>
        <h1 className="mt-6 font-display text-3xl font-extrabold leading-tight">{mode === "signup" || mode === "agency" ? "Créez votre compte" : "Bon retour parmi nous"}</h1>
        <p className="mt-2 text-sm text-white/80">Réservez, gardez vos billets QR et discutez avec les hôtels et agences.</p>
      </div>
      <div className="mx-auto -mt-10 max-w-[1100px] px-4 pb-10 sm:px-6 lg:mt-0 lg:py-16">
        <AuthForms mode={mode ?? "login"} next={next ?? "/mes-voyages"} />
      </div>
    </div>
  );
}
