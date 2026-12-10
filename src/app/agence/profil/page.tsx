import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AgencyLocationButton } from "@/components/AgencyLocationButton";
import { AgencyProfileForm } from "@/components/AgencyProfileForm";
import { db } from "@/db";
import { agencies } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { getAgencyProfile } from "@/lib/agencyProfile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ma fiche agence" };

export default async function AgencyProfilePage() {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) redirect("/connexion?mode=agency");
  const [agency] = await db.select().from(agencies).where(eq(agencies.id, user.agencyId)).limit(1);
  if (!agency) redirect("/agence");
  const p = await getAgencyProfile(agency.id);
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <Link href="/agence" className="text-sm font-bold text-forest">← Console agence</Link>
      <h1 className="font-display text-2xl font-extrabold text-ink">Ma fiche agence</h1>
      <p className="text-sm text-ink-soft">Cette fiche est vue par les voyageurs. Les champs marqués * sont obligatoires.</p>
      <AgencyProfileForm initial={{ logoUrl: p?.logoUrl ?? null, coverUrl: agency.coverUrl, phone: p?.phone ?? user.phone ?? "", whatsapp: p?.whatsapp ?? "", email: p?.email ?? "", address: p?.address ?? "", website: p?.website ?? "", foundedYear: p?.foundedYear ? String(p.foundedYear) : "", city: agency.city ?? "", tagline: agency.tagline ?? "", description: agency.description ?? "", services: (p?.services ?? []).join(", ") }} />
      <AgencyLocationButton />
      <Link href={`/agences/${agency.slug}`} className="block text-center text-sm font-bold text-forest underline">Voir ma fiche publique</Link>
    </main>
  );
}
