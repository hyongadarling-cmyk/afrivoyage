"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_MENUS } from "@/lib/menus";
import { PartnerLogo } from "@/components/Logos";
import { Tilt3D } from "@/components/Scene3D";
import {
  AlertIcon,
  CheckIcon,
  ChevronIcon,
  ClockIcon,
  LockIcon,
  MealIcon,
  PinIcon,
  StarIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/Icons";
import { cn, fcfa, fmtDayLong, fmtTime } from "@/lib/utils";

export type PartnerRow = {
  id: number;
  kind: string;
  name: string;
  slug: string;
  city: string;
  address: string | null;
  image: string | null;
  blurb: string | null;
  rating: number;
  reviewCount: number;
  priceFromFcfa: number;
  amenities: string[];
  commissionPct: number;
  capacity: number;
  plan: string;
  status: string;
  stopServed: string | null;
  offers?: Array<{ name: string; priceFcfa: number }>;
};

export type EventRow = {
  id: number;
  title: string;
  kind: string;
  city: string;
  venue: string | null;
  startsAt: string;
  priceFcfa: number;
  seatsTotal: number;
  seatsSold: number;
  image: string | null;
  description: string | null;
  partnerName: string | null;
  partnerKind: string | null;
  agencyName: string | null;
};

export type PlanOption = { key: string; name: string; priceFcfa: number; period: string; commissionPct?: number; perks: string[]; highlight?: boolean };

const AMENITY_LABEL: Record<string, string> = {
  wifi: "Wi-Fi",
  clim: "Climatisation",
  petitDejeuner: "Petit-déjeuner",
  parking: "Parking gardé",
  plage: "Accès plage",
  navette: "Navette gare",
  restaurant: "Restaurant",
  salle: "Salle de réunion",
  guide: "Guide randonnée",
  toilettes: "Toilettes",
  eau: "Eau",
  boutique: "Boutique",
};


type OrderReceipt = {
  ref: string;
  status: string;
  label: string;
  quantity: number;
  total: number;
  checkIn: string | number | null;
  notes: string | number | null;
  guest: { name: string; phone: string };
  partner: { name: string; city: string; address: string | null; phone: string | null };
};

const METHODS = [
  { key: "mtn", label: "MTN MoMo", color: "#FFCC00", text: "#14201a" },
  { key: "orange", label: "Orange Money", color: "#FF6E00", text: "#fffdf9" },
  { key: "card", label: "Carte bancaire", color: "#14201a", text: "#fffdf9" },
];

export function PartnerMarket({
  kind,
  partners,
  events,
  cities,
  plans,
  authed,
}: {
  kind: "hotel" | "restaurant" | "event";
  partners: PartnerRow[];
  events: EventRow[];
  cities: string[];
  plans: PlanOption[];
  authed: boolean;
}) {
  const router = useRouter();
  const [city, setCity] = useState("toutes");
  const [sort, setSort] = useState<"note" | "prix" | "date">("note");
  const [active, setActive] = useState<null | { type: "partner" | "event"; id: number }>(null);
  const [quantity, setQuantity] = useState(1);
  const [nights, setNights] = useState(2);
  const [method, setMethod] = useState("mtn");
  const [mealIndex, setMealIndex] = useState(0);
  const [guest, setGuest] = useState({ name: "", phone: "", checkIn: "", notes: "" });
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  /* Ouverture directe depuis la fiche partenaire : /restaurants?reserve=slug */
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("reserve");
    const found = slug ? partners.find((p) => p.slug === slug) : undefined;
    if (found) setActive({ type: "partner", id: found.id });
  }, [partners]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const [signup, setSignup] = useState({ name: "", city: cities[0] ?? "Douala", contactName: "", contactPhone: "", plan: plans[0]?.key ?? "partenaire", priceFromFcfa: kind === "hotel" ? "35000" : "3000", stopServed: "", method: "mtn" });

  const filteredPartners = useMemo(() => {
    const rows = partners.filter((partner) => city === "toutes" || partner.city === city);
    return [...rows].sort((a, b) =>
      sort === "prix" ? a.priceFromFcfa - b.priceFromFcfa : sort === "note" ? b.rating - a.rating : a.name.localeCompare(b.name),
    );
  }, [partners, city, sort]);

  const filteredEvents = useMemo(() => {
    const rows = events.filter((event) => city === "toutes" || event.city === city);
    return [...rows].sort((a, b) =>
      sort === "prix" ? a.priceFcfa - b.priceFcfa : new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  }, [events, city, sort]);

  const activePartner = active?.type === "partner" ? partners.find((p) => p.id === active.id) : null;
  const menuOptions =
    activePartner?.offers && activePartner.offers.length
      ? activePartner.offers.map((o) => ({ label: o.name, delta: o.priceFcfa - activePartner.priceFromFcfa }))
      : DEFAULT_MENUS;
  const menu = menuOptions[Math.min(mealIndex, menuOptions.length - 1)];
  const activeEvent = active?.type === "event" ? events.find((e) => e.id === active.id) : null;

  async function payOrder(payload: Record<string, unknown>) {
    if (!authed) {
      setFeedback({ tone: "error", text: "Connectez-vous pour payer dans l'application (compte démo : parvel@afrivoyage.cm / demo1234)." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method, guestName: guest.name, guestPhone: guest.phone, checkIn: guest.checkIn, notes: guest.notes, ...payload }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setFeedback({ tone: "error", text: data.error ?? "Paiement refusé." });
      return;
    }
    if (data.summary) setReceipt(data.summary as OrderReceipt);
    else setFeedback({ tone: "ok", text: `${data.message} Référence ${data.transactionRef}.` });
    setActive(null);
    router.refresh();
  }

  async function submitPartnership(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    const response = await fetch("/api/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ...signup, priceFromFcfa: Number(signup.priceFromFcfa) }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setFeedback({ tone: "error", text: data.error ?? "Inscription impossible." });
      return;
    }
    setFeedback({ tone: "ok", text: data.message });
    setSignup({ ...signup, name: "", contactName: "", contactPhone: "" });
    router.refresh();
  }

  const isEvent = kind === "event";

  return (
    <div className="space-y-10">
      {/* barre de filtres */}
      <div className="sticky top-20 z-30 flex flex-wrap items-center gap-3 rounded-[22px] border border-ink/12 bg-paper/95 p-3.5 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCity("toutes")}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
              city === "toutes" ? "border-ink bg-ink text-paper" : "border-ink/12 bg-sand/60 text-ink-soft hover:border-ink/40",
            )}
          >
            Toutes les villes
          </button>
          {cities.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setCity(name)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
                city === name ? "border-orange bg-orange text-paper" : "border-ink/12 bg-sand/60 text-ink-soft hover:border-orange/50",
              )}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Trier</span>
          {(isEvent
            ? [
                { key: "date", label: "Date" },
                { key: "prix", label: "Prix" },
              ]
            : [
                { key: "note", label: "Note" },
                { key: "prix", label: "Prix" },
              ]
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setSort(option.key as typeof sort)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-bold transition",
                sort === option.key ? "border-forest bg-forest text-paper" : "border-ink/12 bg-paper text-ink-soft hover:border-forest/50",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <p
          className={cn(
            "flex items-start gap-2 rounded-2xl border p-4 text-sm font-semibold",
            feedback.tone === "ok" ? "border-forest/30 bg-forest/8 text-forest" : "border-danger/30 bg-danger/8 text-danger",
          )}
        >
          {feedback.tone === "ok" ? <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />}
          {feedback.text}
          {!authed && (
            <Link href="/connexion" className="ml-auto shrink-0 rounded-full bg-ink px-3 py-1 text-xs font-extrabold text-paper">
              Se connecter
            </Link>
          )}
        </p>
      )}

      {/* grille partenaires / événements */}
      {isEvent ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event) => {
            const left = Math.max(0, event.seatsTotal - event.seatsSold);
            const fill = Math.round((event.seatsSold / Math.max(1, event.seatsTotal)) * 100);
            return (
              <Tilt3D key={event.id}>
                <article className="group h-full overflow-hidden rounded-[26px] border border-ink/12 bg-paper shadow-[0_26px_60px_-46px_rgba(20,32,26,.8)]">
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={event.image ?? undefined}
                      alt={event.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-[1.4s] group-hover:scale-110"
                    />
                    <span className="absolute left-4 top-4 rounded-full bg-paper/92 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink">
                      {event.kind}
                    </span>
                    <span className="absolute bottom-4 left-4 rounded-full bg-ink/80 px-3 py-1 text-[11px] font-extrabold text-paper">
                      {fmtDayLong(event.startsAt).slice(0, 22)} · {fmtTime(event.startsAt)}
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-lg font-extrabold leading-snug">{event.title}</h3>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-ink-soft">
                      <span className="inline-flex items-center gap-1">
                        <PinIcon className="h-3.5 w-3.5" /> {event.venue}, {event.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UsersIcon className="h-3.5 w-3.5" /> {left} place(s) restante(s)
                      </span>
                    </p>
                    <p className="mt-2 text-xs font-bold uppercase tracking-wide text-forest">
                      Organisé par {event.agencyName ?? event.partnerName ?? "AfriVoyage"}
                    </p>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{event.description}</p>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink/10">
                      <div className="h-full rounded-full bg-orange transition-all duration-1000" style={{ width: `${Math.max(4, fill)}%` }} />
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <p className="font-display text-xl font-extrabold">{event.priceFcfa === 0 ? "Gratuit" : fcfa(event.priceFcfa)}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setActive({ type: "event", id: event.id });
                          setQuantity(1);
                        }}
                        className="inline-flex items-center gap-2 rounded-full bg-orange px-4 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-ember"
                      >
                        <WalletIcon className="h-4 w-4" /> Réserver
                      </button>
                    </div>
                  </div>
                </article>
              </Tilt3D>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredPartners.map((partner) => (
            <Tilt3D key={partner.id}>
              <article className="group h-full overflow-hidden rounded-[26px] border border-ink/12 bg-paper shadow-[0_26px_60px_-46px_rgba(20,32,26,.8)]">
                <div className="relative h-44 overflow-hidden">
                  <Link href={`/partenaires/${partner.slug}`} aria-label={`Voir ${partner.name}`} className="absolute inset-0 z-10" />
                  <img
                    src={partner.image ?? (partner.kind === "hotel" ? "/images/hotel.webp" : "/images/restaurant.webp")}
                    alt={partner.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-[1.4s] group-hover:scale-110"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                  <span className="absolute left-4 top-4 flex items-center gap-2">
                    <PartnerLogo kind={partner.kind} className="h-9 w-9" color={partner.kind === "hotel" ? "#116530" : "#FF6E00"} />
                    {partner.plan !== "partenaire" && (
                      <span className="rounded-full bg-orange px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink">{partner.plan}</span>
                    )}
                  </span>
                  <span className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <span className="font-display text-lg font-extrabold text-paper drop-shadow">{partner.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-paper/92 px-2 py-1 text-[11px] font-extrabold text-ink">
                      <StarIcon className="h-3 w-3 fill-gold text-gold" /> {partner.rating.toFixed(1)}
                    </span>
                  </span>
                </div>
                <div className="p-5">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <PinIcon className="h-3.5 w-3.5" /> {partner.city}
                    </span>
                    {partner.stopServed && (
                      <span className="inline-flex items-center gap-1 text-ember">
                        <MealIcon className="h-3.5 w-3.5" /> {partner.stopServed}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <UsersIcon className="h-3.5 w-3.5" /> {partner.capacity} couverts/chambres
                    </span>
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{partner.blurb}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {partner.amenities.slice(0, 5).map((item) => (
                      <span key={item} className="rounded-full bg-clay/60 px-2 py-0.5 text-[10px] font-bold text-ink-soft">
                        {AMENITY_LABEL[item] ?? item}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink/8 pt-4">
                    <div>
                      <p className="font-display text-xl font-extrabold leading-none">{fcfa(partner.priceFromFcfa)}</p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                        {partner.kind === "hotel" ? "la nuit, dès" : "panier moyen"} · commission {partner.commissionPct}%
                      </p>
                    </div>
                    <Link href={`/partenaires/${partner.slug}`} className="text-xs font-extrabold text-forest underline">
                      Voir la fiche
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setActive({ type: "partner", id: partner.id });
                        setQuantity(1);
                        setNights(2);
                        setMealIndex(0);
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-moss"
                    >
                      <WalletIcon className="h-4 w-4" />
                      {partner.kind === "hotel" ? "Réserver" : "Commander"}
                    </button>
                  </div>
                </div>
              </article>
            </Tilt3D>
          ))}
        </div>
      )}

      {/* --------------------------- modale de paiement ------------------ */}
      {active && (activePartner || activeEvent) && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm" onClick={() => setActive(null)}>
          <div
            className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-ink/12 bg-paper p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
                  Votre demande
                </p>
                <h3 className="mt-1.5 font-display text-xl font-extrabold leading-snug">
                  {activePartner ? activePartner.name : activeEvent?.title}
                </h3>
                <p className="mt-1 text-xs font-semibold text-ink-soft">
                  {activePartner ? `${activePartner.city} · ${activePartner.address}` : `${activeEvent?.venue}, ${activeEvent?.city} · ${fmtDayLong(activeEvent!.startsAt)}`}
                </p>
              </div>
              <button type="button" onClick={() => setActive(null)} className="rounded-full border border-ink/12 px-3 py-1 text-xs font-bold" aria-label="Fermer">
                ✕
              </button>
            </div>

            <div className="mt-5 grid gap-3">
              {activePartner?.kind === "hotel" && (
                <>
                  <Stepper label="Nuits" value={nights} onChange={setNights} min={1} max={10} />
                  <Stepper label="Chambres" value={quantity} onChange={setQuantity} min={1} max={6} />
                  <Total label={`Total (${fcfa(activePartner.priceFromFcfa)} × ${quantity} × ${nights} nuit${nights > 1 ? "s" : ""})`} value={activePartner.priceFromFcfa * quantity * nights} commission={Math.round(((activePartner.priceFromFcfa * quantity * nights) * activePartner.commissionPct) / 100)} />
                </>
              )}
              {activePartner?.kind === "restaurant" && (
                <>
                  <div className="grid gap-2">
                    {menuOptions.map((menu, index) => (
                      <button
                        key={menu.label}
                        type="button"
                        onClick={() => setMealIndex(index)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm font-bold transition",
                          mealIndex === index ? "border-orange bg-orange/8 text-ember" : "border-ink/12 bg-sand/50 text-ink-soft hover:border-orange/40",
                        )}
                      >
                        <span>{menu.label}</span>
                        <span>{fcfa(Math.max(1000, activePartner.priceFromFcfa + menu.delta))}</span>
                      </button>
                    ))}
                  </div>
                  <Stepper label="Couverts" value={quantity} onChange={setQuantity} min={1} max={12} />
                  <Total
                    label={`Total commande (${quantity} couvert${quantity > 1 ? "s" : ""})`}
                    value={Math.max(1000, activePartner.priceFromFcfa + menu.delta) * quantity}
                    commission={Math.round((Math.max(1000, activePartner.priceFromFcfa + menu.delta) * quantity * activePartner.commissionPct) / 100)}
                  />
                  {activePartner.stopServed && (
                    <p className="flex items-start gap-2 rounded-xl bg-orange/8 p-3 text-xs text-ink-soft">
                      <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-ember" />
                      Servie à l'arrêt « {activePartner.stopServed} » : le restaurant reçoit l'heure d'arrivée du bus et le
                      nombre de passagers avant le départ.
                    </p>
                  )}
                </>
              )}
              {activeEvent && (
                <>
                  <Stepper label="Billets" value={quantity} onChange={setQuantity} min={1} max={Math.max(1, activeEvent.seatsTotal - activeEvent.seatsSold)} />
                  <Total label={`Total (${quantity} × ${activeEvent.priceFcfa === 0 ? "gratuit" : fcfa(activeEvent.priceFcfa)})`} value={activeEvent.priceFcfa * quantity} commission={Math.round((activeEvent.priceFcfa * quantity * 8) / 100)} />
                </>
              )}

              <div className="grid gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Moyen de paiement</span>
                <div className="grid grid-cols-3 gap-2">
                  {METHODS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setMethod(item.key)}
                      className={cn(
                        "rounded-xl border-2 px-2 py-2.5 text-[11px] font-extrabold transition",
                        method === item.key ? "border-orange" : "border-ink/10 hover:border-ink/30",
                      )}
                      style={method === item.key ? { backgroundColor: item.color, color: item.text } : undefined}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {activePartner && (
              <div className="mt-4 grid gap-2 rounded-2xl border border-ink/10 bg-sand/50 p-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Qui réserve ?</p>
                <input value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} placeholder="Nom et prénom" className="h-11 rounded-xl border border-ink/12 bg-white px-3 text-sm font-semibold" />
                <input value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} inputMode="tel" placeholder="Téléphone (WhatsApp de préférence)" className="h-11 rounded-xl border border-ink/12 bg-white px-3 text-sm font-semibold" />
                {activePartner.kind === "hotel" && (
                  <label className="text-[11px] font-bold text-ink-soft">Date d&apos;arrivée<input type="date" value={guest.checkIn} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setGuest({ ...guest, checkIn: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-ink/12 bg-white px-3 text-sm font-semibold" /></label>
                )}
                <input value={guest.notes} onChange={(e) => setGuest({ ...guest, notes: e.target.value })} placeholder={activePartner.kind === "hotel" ? "Demande particulière (facultatif)" : "Heure d'arrivée du bus, allergies… (facultatif)"} className="h-11 rounded-xl border border-ink/12 bg-white px-3 text-sm font-semibold" />
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (activeEvent) {
                  payOrder({ kind: "event", eventId: activeEvent.id, quantity });
                } else if (activePartner?.kind === "hotel") {
                  payOrder({ kind: "hotel", partnerId: activePartner.id, nights, rooms: quantity });
                } else if (activePartner) {
                  payOrder({
                    kind: "meal",
                    partnerId: activePartner.id,
                    meal: menu.label,
                    quantity,
                  });
                }
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-orange px-6 py-3.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
            >
              <LockIcon className="h-4 w-4" />
              {busy ? "Envoi en cours…" : !authed ? "Se connecter pour réserver" : activePartner ? "Envoyer la demande" : "Réserver"}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
              L'établissement doit accepter votre demande avant qu'elle soit confirmée. Vous êtes prévenu dans l'application ; aucun montant n'est dû tant qu'elle n'est pas acceptée.
            </p>
          </div>
        </div>
      )}

      {receipt && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm" onClick={() => setReceipt(null)}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] bg-paper p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">Fiche de réservation</p>
            <h3 className="mt-1 font-display text-xl font-extrabold text-ink">{receipt.partner.name}</h3>
            <span className="mt-2 inline-flex rounded-full bg-orange/15 px-3 py-1 text-xs font-extrabold text-ink">{receipt.status === "en_attente" ? "En attente de confirmation par l'établissement" : "Confirmée"}</span>
            <dl className="mt-4 divide-y divide-ink/10 text-sm">
              {([
                ["Référence", receipt.ref],
                ["Établissement", `${receipt.partner.name} · ${receipt.partner.city}${receipt.partner.address ? ` · ${receipt.partner.address}` : ""}`],
                ["Contact", receipt.partner.phone ?? "Communiqué après acceptation"],
                ["Réservé par", `${receipt.guest.name} · ${receipt.guest.phone}`],
                ["Détail", `${receipt.label} (× ${receipt.quantity})`],
                ...(receipt.checkIn ? [["Arrivée", String(receipt.checkIn)]] : []),
                ...(receipt.notes ? [["Votre note", String(receipt.notes)]] : []),
                ["Total", fcfa(receipt.total)],
                ["Paiement", "À régler après acceptation (aucun débit pour l'instant)"],
              ] as Array<[string, string]>).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2"><dt className="shrink-0 text-ink-soft">{k}</dt><dd className="text-right font-bold text-ink">{v}</dd></div>
              ))}
            </dl>
            <button type="button" onClick={() => setReceipt(null)} className="mt-5 h-12 w-full rounded-full bg-orange font-display text-sm font-extrabold text-paper">Fermer</button>
          </div>
        </div>
      )}

      {/* --------------------------- devenir partenaire ------------------ */}
      {!isEvent && (
        <section id="partenariat" className="rounded-[30px] border border-ink/12 bg-ink p-6 text-sand sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr]">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">
                {kind === "hotel" ? "Devenir hôtel partenaire" : "Devenir restaurant partenaire"}
              </p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight text-paper sm:text-3xl">
                {kind === "hotel"
                  ? "Remplissez vos chambres avec les voyageurs qui arrivent en bus"
                  : "Connaissez à l'avance le nombre de couverts et l'heure d'arrivée du bus"}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-sand/70">
                {kind === "hotel"
                  ? "Publicité géolocalisée poussée à l'arrivée en ville, réservation et paiement dans l'app, commission réduite selon votre plan, versement Mobile Money sous 48 h."
                  : "Votre menu apparaît sur la fiche du trajet et dans les arrêts prévus. Les commandes passées avant le départ sont prêtes à la descente : service rapide, table pleine, zéro perte."}
              </p>
              <ul className="mt-5 space-y-2 text-sm text-sand/70">
                {["Inscription vérifiée par SMS", "Paiement de l'abonnement en Mobile Money", "Statistiques de fréquentation par arrêt", "Aucun frais caché : commission annoncée"].map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[26px] border border-sand/15 bg-sand/6 p-5 backdrop-blur">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sand/60">Formules d'abonnement</p>
              <div className="mt-3 grid gap-2">
                {plans.map((plan) => (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setSignup({ ...signup, plan: plan.key })}
                    className={cn(
                      "rounded-2xl border p-3.5 text-left transition",
                      signup.plan === plan.key ? "border-orange bg-orange/12" : "border-sand/15 bg-ink/30 hover:border-sand/40",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-display text-sm font-extrabold text-paper">{plan.name}</span>
                      <span className="font-display text-sm font-extrabold text-gold">
                        {fcfa(plan.priceFcfa)}
                        <span className="text-[10px] text-sand/50">{plan.period}</span>
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-sand/60">
                      commission plateforme {plan.commissionPct ?? 15} % · {plan.perks.length} avantage(s)
                    </p>
                  </button>
                ))}
              </div>

              <form onSubmit={submitPartnership} className="mt-4 grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <DarkField label="Nom de l'établissement" value={signup.name} onChange={(v) => setSignup({ ...signup, name: v })} placeholder={kind === "hotel" ? "Hôtel Belvédère" : "Chez Mama Awa"} />
                  <DarkField label="Ville" value={signup.city} onChange={(v) => setSignup({ ...signup, city: v })} options={cities} />
                  <DarkField label="Contact" value={signup.contactName} onChange={(v) => setSignup({ ...signup, contactName: v })} placeholder="Nom du gérant" />
                  <DarkField label="Téléphone" value={signup.contactPhone} onChange={(v) => setSignup({ ...signup, contactPhone: v })} placeholder="+237 6 …" />
                  <DarkField
                    label={kind === "hotel" ? "Prix nuitée (FCFA)" : "Panier moyen (FCFA)"}
                    value={signup.priceFromFcfa}
                    onChange={(v) => setSignup({ ...signup, priceFromFcfa: v })}
                  />
                  {kind === "restaurant" && (
                    <DarkField
                      label="Arrêt desservi"
                      value={signup.stopServed}
                      onChange={(v) => setSignup({ ...signup, stopServed: v })}
                      placeholder="Relais routier d'Édéa"
                    />
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-orange px-5 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
                >
                  <ChevronIcon className="h-4 w-4" /> Envoyer ma demande de partenariat
                </button>
              </form>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Stepper({ label, value, onChange, min, max }: { label: string; value: number; onChange: (value: number) => void; min: number; max: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-ink/12 bg-sand/50 px-4 py-2.5">
      <span className="text-sm font-bold">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} className="grid h-8 w-8 place-items-center rounded-lg border border-ink/12 bg-paper font-bold transition hover:border-orange hover:text-orange">
          −
        </button>
        <span className="w-8 text-center font-display text-lg font-extrabold">{value}</span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} className="grid h-8 w-8 place-items-center rounded-lg border border-ink/12 bg-paper font-bold transition hover:border-orange hover:text-orange">
          +
        </button>
      </span>
    </div>
  );
}

function Total({ label, value, commission }: { label: string; value: number; commission: number }) {
  return (
    <div className="rounded-xl border border-forest/25 bg-forest/8 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">{label}</span>
        <span className="font-display text-xl font-extrabold text-forest">{value === 0 ? "Gratuit" : fcfa(value)}</span>
      </div>
      <p className="mt-1 text-[11px] text-ink-soft">dont commission plateforme {fcfa(commission)} · versement partenaire sous 48 h</p>
    </div>
  );
}

function DarkField({
  label,
  value,
  onChange,
  placeholder,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  options?: string[];
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-sand/55">{label}</span>
      {options ? (
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full rounded-xl border border-sand/20 bg-ink/40 px-3 text-sm font-semibold text-sand outline-none focus:border-orange"
        >
          {options.map((option) => (
            <option key={option} value={option} className="text-ink">
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-11 w-full rounded-xl border border-sand/20 bg-ink/40 px-3 text-sm font-semibold text-sand placeholder:text-sand/35 outline-none focus:border-orange"
        />
      )}
    </label>
  );
}
