import type { Metadata } from "next";
import Link from "next/link";
import { BoardingScanner } from "@/components/BoardingScanner";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Embarquement — AfriVoyage", robots: { index: false } };

export default async function BoardingPage() {
  const user = await currentUser();
  if (!user || user.role !== "agency") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Embarquement</h1>
        <p className="mt-3 text-sm text-ink-soft">Réservé aux agences : connectez-vous avec votre compte agence.</p>
        <Link href="/connexion?next=/embarquement" className="mt-6 inline-flex rounded-full bg-orange px-6 py-3 text-sm font-extrabold text-white">Se connecter</Link>
      </div>
    );
  }
  return <BoardingScanner />;
}
