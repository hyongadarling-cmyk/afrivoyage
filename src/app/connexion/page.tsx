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
  const mode = Array.isArray(sp.mode) ? sp.mode[0] : sp.mode;
  if (user && next && next.startsWith("/") && !next.startsWith("//")) redirect(next);
  if (user && !mode) redirect(user.role === "agency" ? "/agence" : "/");
  if (user) {
    /* Déjà connecté et demande « S'inscrire » : on l'explique au lieu de l'envoyer ailleurs */
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Vous êtes déjà connecté</h1>
        <p className="mt-2 text-sm text-ink-soft">Compte : <b>{user.name}</b> ({user.role === "admin" ? "administrateur" : user.role === "agency" ? "agence" : "voyageur"}). Pour créer un autre compte, déconnectez-vous d&apos;abord.</p>
        <div className="mt-6 grid gap-2">
          <a href="/" className="rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-ink">Aller à l&apos;accueil</a>
          {user.role === "admin" && <a href="/admin" className="rounded-full border border-ink/15 px-6 py-3 text-sm font-extrabold text-ink">Administration</a>}
          {user.role === "agency" && <a href="/agence" className="rounded-full border border-ink/15 px-6 py-3 text-sm font-extrabold text-ink">Mon agence</a>}
          <a href="/profil" className="rounded-full border border-ink/15 px-6 py-3 text-sm font-extrabold text-ink">Mon profil (déconnexion)</a>
        </div>
      </div>
    );
  }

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
