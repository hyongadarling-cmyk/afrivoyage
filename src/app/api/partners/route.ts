import { currentUser } from "@/lib/auth";
import { BookingError } from "@/lib/booking";
import { listPartners, networkVolumes, partnerCities, signupPartner } from "@/lib/partners";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? undefined;
  const city = url.searchParams.get("city") ?? undefined;
  const [rows, cities, volumes] = await Promise.all([listPartners(kind, city), partnerCities(), networkVolumes()]);
  return Response.json({ partners: rows, cities, volumes });
}

export async function POST(request: Request) {
  const user = await currentUser();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = body.kind === "restaurant" ? "restaurant" : "hotel";
  const name = String(body.name ?? "").trim();
  const city = String(body.city ?? "").trim();
  const contactName = String(body.contactName ?? user?.name ?? "").trim();
  const contactPhone = String(body.contactPhone ?? user?.phone ?? "").trim();

  if (name.length < 3) return Response.json({ error: "Indiquez le nom de l'établissement." }, { status: 400 });
  if (!city) return Response.json({ error: "Indiquez la ville du partenaire." }, { status: 400 });
  if (!contactName || contactPhone.replace(/\D/g, "").length < 8) {
    return Response.json({ error: "Contact et numéro de téléphone obligatoires pour la vérification." }, { status: 400 });
  }

  try {
    const result = await signupPartner({
      kind,
      name,
      city,
      address: body.address ? String(body.address) : undefined,
      contactName,
      contactPhone,
      plan: String(body.plan ?? "partenaire"),
      priceFromFcfa: Number(body.priceFromFcfa ?? (kind === "hotel" ? 25000 : 3000)),
      method: String(body.method ?? "mtn"),
      userId: user?.id ?? null,
      stopServed: body.stopServed ? String(body.stopServed) : undefined,
    });
    return Response.json({
      ok: true,
      ...result,
      message:
        kind === "hotel"
          ? `Partenariat hôtel enregistré. Votre fiche passe en vérification, l'abonnement ${result.plan.name} sera prélevé après validation KYC.`
          : `Restaurant partenaire enregistré. Vous recevrez le nombre de passagers et l'heure d'arrivée avant chaque arrêt.`,
    });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "Inscription partenaire impossible." }, { status: 500 });
  }
}
