import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agencies, agencyProfiles } from "@/db/schema";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const okImage = (v: unknown): string | null | undefined => {
  if (v === null || v === "") return null;
  if (typeof v !== "string") return undefined;
  if (/^https:\/\/\S+$/.test(v) && v.length < 600) return v;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 700_000) return v;
  return undefined;
};

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || user.role !== "agency" || !user.agencyId) return Response.json({ error: "Réservé aux agences connectées." }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const txt = (k: string, max: number) => (typeof b[k] === "string" ? String(b[k]).trim().slice(0, max) : "");
  const logo = okImage(b.logoUrl);
  const cover = okImage(b.coverUrl);
  const phone = txt("phone", 40);
  const address = txt("address", 220);
  const city = txt("city", 90);
  if (logo === undefined || cover === undefined) return Response.json({ error: "Image invalide (JPEG, PNG ou WebP, taille réduite)." }, { status: 400 });
  if (!logo) return Response.json({ error: "Le logo est obligatoire." }, { status: 400 });
  if (!/^\+?[\d\s().-]{8,}$/.test(phone) || phone.replace(/\D/g, "").length < 8) return Response.json({ error: "Téléphone invalide (ex. +237 6 99 00 11 22)." }, { status: 400 });
  if (address.length < 5) return Response.json({ error: "L'adresse du siège est obligatoire." }, { status: 400 });
  if (city.length < 2) return Response.json({ error: "La ville est obligatoire." }, { status: 400 });
  const email = txt("email", 160);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return Response.json({ error: "E-mail invalide." }, { status: 400 });
  const year = Number(b.foundedYear);
  const services = Array.isArray(b.services) ? (b.services as unknown[]).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 8) : [];
  const values = {
    agencyId: user.agencyId,
    logoUrl: logo,
    phone,
    whatsapp: txt("whatsapp", 40) || null,
    email: email || null,
    address,
    website: txt("website", 160) || null,
    foundedYear: Number.isInteger(year) && year >= 1950 && year <= new Date().getFullYear() ? year : null,
    services,
    updatedAt: new Date(),
  };
  try {
    await db.insert(agencyProfiles).values(values).onConflictDoUpdate({ target: agencyProfiles.agencyId, set: values });
  } catch (e) {
    const err = e as { code?: string; message?: string; cause?: { code?: string; message?: string } };
    const code = err.cause?.code ?? err.code ?? "";
    const detail = String(err.cause?.message ?? err.message ?? "").slice(0, 160);
    console.error("agency profile save failed", code, detail);
    const hint = code === "42P01" ? "La table agency_profiles n'existe pas dans cette base." : code === "42501" ? "L'application n'a pas le droit d'écrire dans agency_profiles (droits ou règles RLS Supabase)." : "Erreur base de données.";
    return Response.json({ error: `${hint} [${code || "?"}] ${detail}` }, { status: 503 });
  }
  try {
    await db.update(agencies).set({ city, tagline: txt("tagline", 220) || null, description: txt("description", 1200) || null, ...(cover !== null ? { coverUrl: cover } : {}) }).where(eq(agencies.id, user.agencyId));
  } catch (e) {
    const err = e as { code?: string; message?: string; cause?: { code?: string; message?: string } };
    console.error("agency update failed", err.cause?.code ?? err.code, err.message);
    return Response.json({ error: `Fiche enregistrée mais la ville/description n'a pas pu être mise à jour. [${err.cause?.code ?? err.code ?? "?"}] ${String(err.cause?.message ?? err.message ?? "").slice(0, 120)}` }, { status: 500 });
  }
  return Response.json({ ok: true, message: "Fiche enregistrée." });
}
