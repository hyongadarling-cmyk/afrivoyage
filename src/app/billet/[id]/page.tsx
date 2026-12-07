import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { TicketTools } from "@/components/TravelerActions";
import { Pill, SafetyDial } from "@/components/Shared";
import { AfriMark, CameraIcon, CheckIcon, ClockIcon, LockIcon, PinIcon, QrIcon, ShieldIcon, UsersIcon } from "@/components/Icons";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { branches } from "@/db/schema";
import { ticketByCode } from "@/lib/data";
import { cn, durationLabel, fcfa, fmtDayLong, fmtTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TicketPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const found = await ticketByCode(code);
  if (!found) notFound();

  const { ticket, booking, trip, agency, vehicle, origin, destination } = found;
  /* Le guichet choisi par le voyageur passe avant celui du départ */
  const boardingId = booking.boardingBranchId ?? trip.branchId;
  const branchRows = boardingId ? await db.select().from(branches).where(eq(branches.id, boardingId)).limit(1) : [];
  const branch = branchRows[0] ?? null;
  const qrPayload = `AFRIVOYAGE|${ticket.code}|${booking.ref}|${ticket.seatLabel}|${booking.passengerName}`;
  const qrSvg = await QRCode.toString(qrPayload, {
    type: "svg",
    margin: 1,
    width: 240,
    errorCorrectionLevel: "M",
    color: { dark: "#14201a", light: "#ffffff" },
  });

  const checked = ticket.status === "checked";
  const cancelled = ticket.status === "cancelled";

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 lg:py-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange">Billet numérique</p>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            AfriVoyage · {origin} <span className="text-orange">→</span> {destination}
          </h1>
        </div>
        <Link href="/mes-voyages" className="text-sm font-bold text-forest transition hover:text-orange">
          ← Mes voyages
        </Link>
      </div>

      <div className="card-lift relative overflow-hidden rounded-[32px] border border-ink/12 bg-paper shadow-[0_50px_100px_-60px_rgba(20,32,26,.85)]">
        <div className="h-2 w-full" style={{ backgroundColor: agency.color }} />

        {cancelled && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-paper/85 backdrop-blur-sm">
            <div className="text-center">
              <p className="font-display text-2xl font-extrabold text-danger">Billet annulé</p>
              <p className="mt-2 text-sm text-ink-soft">Ce QR n'est plus valide à l'embarquement.</p>
            </div>
          </div>
        )}

        <div className="grid gap-0 lg:grid-cols-[1.35fr_.65fr]">
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <AfriMark className="h-10 w-10" />
                <div>
                  <p className="font-display text-sm font-extrabold uppercase tracking-[0.16em]">AfriVoyage</p>
                  <p className="text-[11px] text-ink-soft">Billet de voyage interurbain</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Réservation</p>
                <p className="font-mono text-sm font-bold">{booking.ref}</p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-end gap-x-10 gap-y-5">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Départ</p>
                <p className="font-display text-4xl font-extrabold leading-none">{fmtTime(trip.departAt)}</p>
                <p className="mt-1.5 text-sm font-semibold text-ink-soft">{origin}</p>
              </div>
              <div className="min-w-[120px] flex-1">
                <svg viewBox="0 0 160 24" className="h-6 w-full" preserveAspectRatio="none">
                  <path d="M4 12h152" stroke="rgba(20,32,26,.25)" strokeWidth="2" strokeDasharray="6 6" />
                  <circle cx="4" cy="12" r="4" fill="#116530" />
                  <circle cx="156" cy="12" r="4" fill="#FF6E00" />
                </svg>
                <p className="mt-1 text-center text-[11px] font-bold text-ink-soft">
                  {durationLabel(trip.departAt, trip.arriveAt)} · {trip.distanceKm} km
                </p>
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Arrivée</p>
                <p className="font-display text-4xl font-extrabold leading-none">{fmtTime(trip.arriveAt)}</p>
                <p className="mt-1.5 text-sm font-semibold text-ink-soft">{destination}</p>
              </div>
            </div>

            <dl className="mt-7 grid gap-4 border-t border-dashed border-ink/15 pt-6 sm:grid-cols-2">
              <Info label="Passager" value={booking.passengerName} icon={<UsersIcon className="h-4 w-4" />} />
              <Info label="Siège" value={`${ticket.seatLabel}${ticket.priorityBoarding ? " · embarquement prioritaire" : ""}`} icon={<PinIcon className="h-4 w-4" />} />
              <Info label="Date" value={fmtDayLong(trip.departAt)} icon={<ClockIcon className="h-4 w-4" />} />
              <Info label="Agence" value={agency.name} icon={<AfriMark className="h-4 w-4" />} />
              <Info
                label="Point d'embarquement"
                value={branch ? `${branch.name} — ${branch.city}, ${branch.zone}${branch.address ? ` (${branch.address})` : ""}` : `Gare de ${agency.city ?? origin}`}
                icon={<PinIcon className="h-4 w-4" />}
              />
              <Info label="Bus & plaque" value={`${vehicle.label} · ${vehicle.plate}`} icon={<ShieldIcon className="h-4 w-4" />} />
              <Info label="Chauffeur" value={vehicle.driverName ?? "—"} icon={<CameraIcon className="h-4 w-4" />} />
              <Info label="Montant payé" value={fcfa(booking.totalFcfa)} icon={<CheckIcon className="h-4 w-4" />} />
              <Info
                label="Contrôle biométrique"
                value={booking.selfieRef ? `Selfie ${booking.selfieRef} affiché au scan` : "Selfie à prendre à l'embarquement"}
                icon={<LockIcon className="h-4 w-4" />}
              />
            </dl>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {checked ? <Pill tone="green">✓ Validé à l'embarquement</Pill> : <Pill tone="orange">À scanner à l'embarquement</Pill>}
              {ticket.priorityBoarding && <Pill tone="gold">Embarquement prioritaire</Pill>}
              {booking.shareItinerary && <Pill tone="sky">Itinéraire partagé · {booking.trustedContact}</Pill>}
              {booking.insuranceFcfa > 0 && <Pill tone="green">Assurance incluse</Pill>}
              <Pill tone="neutral">Score sécurité {trip.safetyScore}/100</Pill>
            </div>

            <p className="mt-6 rounded-2xl border border-ink/12 bg-sand/60 p-4 text-sm leading-relaxed text-ink-soft">
              Présentez ce code à l'entrée du bus, 30 minutes avant le départ. Le scan affiche votre photo au chauffeur :
              le billet est nominatif et ne peut être validé qu'une seule fois.
            </p>
          </div>

          {/* QR stub */}
          <div className="relative border-t border-dashed border-ink/20 bg-clay/35 p-6 sm:p-8 lg:border-l lg:border-t-0">
            <span className="absolute -left-3 top-[-14px] hidden h-7 w-7 rounded-full bg-sand lg:block" />
            <span className="absolute -right-3 top-[-14px] hidden h-7 w-7 rounded-full bg-sand lg:block" />
            <div className="flex flex-col items-center">
              <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
                <QrIcon className="h-4 w-4 text-orange" /> QR unique passager
              </p>
              <div
                className={cn(
                  "mt-4 rounded-2xl border border-ink/12 bg-paper p-3 shadow-[0_18px_40px_-28px_rgba(20,32,26,.8)]",
                  checked && "opacity-60 grayscale",
                )}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className="mt-4 font-mono text-[11px] font-bold tracking-tight text-ink">{ticket.code}</p>
              <div className="mt-5 w-full rounded-2xl border border-forest/25 bg-forest/8 p-3 text-center">
                <SafetyDial score={trip.safetyScore} size={64} className="justify-center" />
                <p className="mt-2 text-[11px] font-semibold text-ink-soft">
                  Trajet noté par la télémétrie embarquée
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <TicketTools
          code={ticket.code}
          passenger={booking.passengerName}
          seat={ticket.seatLabel}
          origin={origin}
          destination={destination}
          departAt={trip.departAt.toISOString()}
          agency={agency.name}
          bookingRef={booking.ref}
        />
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { title: "Rappel automatique", text: "SMS 24 h avant le départ, puis notification 45 minutes avant l'embarquement." },
          { title: "Contact de confiance", text: booking.shareItinerary ? `${booking.trustedContact} reçoit le suivi et l'alerte d'arrivée en ville.` : "Activez le partage d'itinéraire à la prochaine réservation." },
          { title: "Bouton SOS", text: "Accessible depuis « Mes voyages » pendant le trajet : position GPS aux secours et à la famille." },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-ink/12 bg-paper p-4">
            <p className="font-display text-sm font-extrabold">{card.title}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{card.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sand text-forest">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">{label}</dt>
        <dd className="mt-0.5 truncate font-display text-sm font-extrabold text-ink">{value}</dd>
      </div>
    </div>
  );
}
