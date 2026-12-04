import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { agencies, bookings, cities, trips, vehicles } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { branches } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { PaymentFlow } from "@/components/PaymentFlow";
import { CheckIcon, QrIcon, WalletIcon } from "@/components/Icons";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  await ensureSeeded();
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(`/connexion?next=${encodeURIComponent(`/paiement/${id}`)}`);

  const [booking] = await db.select().from(bookings).where(eq(bookings.id, Number(id))).limit(1);
  if (!booking || booking.userId !== user.id) redirect("/mes-voyages");
  if (booking.status === "confirmed") redirect(`/billet/${booking.ref}`);

  const [trip] = await db.select().from(trips).where(eq(trips.id, booking.tripId)).limit(1);
  const [agency] = await db.select().from(agencies).where(eq(agencies.id, trip.agencyId)).limit(1);
  const [branch] = booking.boardingBranchId ? await db.select().from(branches).where(eq(branches.id, booking.boardingBranchId)).limit(1) : [];
  const boardingPoint = branch ? `${branch.city} · ${branch.zone}${branch.address ? ` · ${branch.address}` : ""}` : null;
  const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, trip.vehicleId)).limit(1);
  const [origin] = await db.select().from(cities).where(eq(cities.id, trip.originCityId)).limit(1);
  const [destination] = await db
    .select({ name: sql<string>`${cities.name}` })
    .from(cities)
    .where(eq(cities.id, trip.destCityId))
    .limit(1);

  const steps = [
    { label: "Réservation", done: true, icon: QrIcon },
    { label: "Paiement Mobile Money", done: false, icon: WalletIcon },
    { label: "Billet QR", done: false, icon: CheckIcon },
  ];

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">Étape 2 sur 3</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Payez votre billet, recevez le QR immédiatement
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Réservation <span className="font-bold text-ink">{booking.ref}</span> · sièges{" "}
            <span className="font-bold text-ink">{booking.seatLabels.join(", ")}</span> · verrouillés pendant 10 minutes.
          </p>
        </div>
        <ol className="flex items-center gap-2">
          {steps.map((step, index) => (
            <li key={step.label} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-full border-2 transition",
                  step.done
                    ? "border-forest bg-forest text-paper"
                    : index === 1
                      ? "border-orange bg-orange/12 text-orange"
                      : "border-ink/15 bg-paper text-ink-soft",
                )}
              >
                <step.icon className="h-4 w-4" />
              </span>
              <span className={cn("hidden text-xs font-bold sm:block", step.done || index === 1 ? "text-ink" : "text-ink-soft")}>
                {step.label}
              </span>
              {index < steps.length - 1 && <span className="h-px w-6 bg-ink/15" />}
            </li>
          ))}
        </ol>
      </div>

      {booking.status === "cancelled" ? (
        <div className="mx-auto max-w-xl rounded-[28px] border border-danger/30 bg-danger/6 p-8 text-center">
          <h2 className="font-display text-xl font-extrabold text-danger">Cette réservation est fermée</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Elle a été annulée ou son paiement a échoué. Les sièges ont été remis en vente : relancez une recherche pour
            réserver à nouveau.
          </p>
          <Link
            href={`/trajet/${booking.tripId}`}
            className="mt-5 inline-flex rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
          >
            Retour au trajet
          </Link>
        </div>
      ) : (
        <PaymentFlow
          bookingId={booking.id}
          summary={{
            ref: booking.ref,
            totalFcfa: booking.totalFcfa,
            insuranceFcfa: booking.insuranceFcfa,
            commissionFcfa: booking.commissionFcfa,
            seats: booking.seatLabels,
            passengerName: booking.passengerName,
            origin: origin.name,
            destination: destination?.name ?? "—",
            departAt: trip.departAt.toISOString(),
            arriveAt: trip.arriveAt.toISOString(),
            agencyName: agency.name,
            agencyCity: agency.city ?? undefined,
            bookerName: user.name,
            boardingPoint: boardingPoint ?? undefined,
            passengerPhone: booking.passengerPhone ?? undefined,
            vehicleLabel: vehicle.label,
            plate: vehicle.plate,
            roundTrip: booking.roundTrip,
            defaultPhone: user.phone ?? "",
          }}
        />
      )}
    </div>
  );
}
