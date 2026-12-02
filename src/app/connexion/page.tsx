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
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 lg:py-16">
      <AuthForms mode={mode ?? "login"} next={next ?? "/mes-voyages"} />
    </div>
  );
}
