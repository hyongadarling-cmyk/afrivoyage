import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agencyProfiles } from "@/db/schema";

export type AgencyProfile = typeof agencyProfiles.$inferSelect;

/* Lecture tolérante : si la table n'existe pas encore (SQL non exécuté), la fiche s'affiche sans ces données. */
export async function getAgencyProfile(agencyId: number): Promise<AgencyProfile | null> {
  try {
    const [row] = await db.select().from(agencyProfiles).where(eq(agencyProfiles.agencyId, agencyId)).limit(1);
    return row ?? null;
  } catch {
    return null;
  }
}

/* Éléments indispensables pour une fiche pro */
export function profileGaps(p: Partial<AgencyProfile> | null, hasCity: boolean): string[] {
  const gaps: string[] = [];
  if (!p?.logoUrl) gaps.push("logo");
  if (!p?.phone) gaps.push("téléphone");
  if (!p?.address) gaps.push("adresse");
  if (!hasCity) gaps.push("ville");
  return gaps;
}
