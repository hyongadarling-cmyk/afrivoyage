import { PARTNERS } from "@/lib/features";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { EnRouteCard } from "@/components/EnRouteCard";
import { HomeSearchBar } from "@/components/HomeSearchBar";
import { SignupBanner } from "@/components/SignupBanner";
import { currentUser } from "@/lib/auth";
import { listCities } from "@/lib/data";
import { cityImage } from "@/lib/media";
import { listPartners } from "@/lib/partners";
import { fcfa, fmtDayShort, fmtTime } from "@/lib/utils";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

const TILES: Array<{ emoji: string; title: string; sub: string; href?: string; tone: string }> = [
  ...(PARTNERS ? [{ emoji: "🛏️", title: "Hébergements", sub: "Hôtels & +", href: "/hotels", tone: "bg-sky/10" }] : [{ emoji: "🏢", title: "Agences", sub: "Comparer et choisir", href: "/agences", tone: "bg-sky/10" }]),
  { emoji: "🚌", title: "Transports", sub: "Bus interurbains", href: "/recherche", tone: "bg-forest/10" },
  ...(PARTNERS ? [{ emoji: "🏝️", title: "Activités", sub: "Excursions", href: "/offres?type=activite", tone: "bg-orange/15" }, { emoji: "✈️", title: "Voyages organisés", sub: "Circuits", href: "/offres?type=circuit", tone: "bg-clay/70" }] : [{ emoji: "🎫", title: "Mes billets", sub: "Billet QR", href: "/mes-voyages", tone: "bg-orange/15" }, { emoji: "🛡️", title: "Sécurité", sub: "Agences vérifiées", href: "/securite", tone: "bg-clay/70" }]),
];

const TRUST = [
  ["🛡️", "Agences vérifiées"],
  ["💺", "Siège garanti"],
  ["🎫", "Billet QR"],
  ["🔔", "Alertes de départ"],
];

export default async function HomePage() {
  const jar = await cookies();
  if (!jar.get("av_session") && !jar.get("av_seen")) redirect("/bienvenue");
  const user = await currentUser();
  const nextTrip = user
    ? ((await db.execute(sql`select co.name as o, cd.name as d, t.depart_at, b.ref, (select string_agg(seat_label, ', ') from tickets k where k.booking_id = b.id and k.status = 'valid') as seats from bookings b join trips t on t.id = b.trip_id join cities co on co.id = t.origin_city_id join cities cd on cd.id = t.dest_city_id where b.user_id = ${user.id} and b.status = 'confirmed' and t.status = 'scheduled' and t.depart_at > now() order by t.depart_at limit 1`)).rows[0] as { o: string; d: string; depart_at: Date; ref: string; seats: string | null } | undefined)
    : undefined;
  const [cities, partnerRows, minPrices, unread] = await Promise.all([
    listCities(),
    listPartners(),
    db.execute(sql`select c.name, min(t.price_fcfa)::int as price from trips t join cities c on c.id = t.dest_city_id join agencies a on a.id = t.agency_id where t.status = 'scheduled' and t.depart_at > now() and a.verification_status = 'verifie' and a.subscription_status <> 'suspendu' group by c.name`),
    user ? db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false))).limit(99) : Promise.resolve([]),
  ]);
  const priceByCity = new Map((minPrices.rows as Array<{ name: string; price: number }>).map((r) => [r.name, r.price]));
  const names = cities.map((c) => c.name);
  const popular = cities.slice(0, 6);
  const featured = partnerRows.filter((p) => p.kind === "hotel").slice(0, 3);
  const initials = user ? user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "";

  return (
    <div className="pb-6">
      {!user && <SignupBanner />}
      {/* L'écran d'accueil a son propre en-tête sur mobile */}
      <style>{"@media (max-width:1023px){header.sticky{display:none}}"}</style>

      <section className="rounded-b-[2rem] bg-gradient-to-b from-forest to-moss px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))] text-white lg:rounded-none lg:pt-8">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-center justify-between lg:hidden">
            <Link href="/" className="flex items-center gap-2">
              <img src="/icons/logo-mark.png" alt="" width={44} height={38} className="h-10 w-auto" />
              <span className="leading-tight">
                <span className="block font-display text-2xl font-extrabold">Afri<span className="text-orange">voyage</span></span>
                <span className="block text-[10px] font-bold text-white/85">Voyagez • Découvrez • Profitez</span>
              </span>
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/notifications" aria-label="Alertes" className="relative grid h-10 w-10 place-items-center">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" /></svg>
                {unread.length > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-extrabold">{unread.length > 9 ? "9+" : unread.length}</span>}
              </Link>
              <Link href={user ? "/profil" : "/connexion"} aria-label="Mon profil" className="grid h-11 w-11 place-items-center rounded-full bg-orange font-display text-sm font-extrabold text-ink">{initials || "👤"}</Link>
            </div>
          </div>
          <div className="mt-4 lg:mt-0"><HomeSearchBar cities={names} defaultFrom={names.includes("Douala") ? "Douala" : (names[0] ?? "Douala")} /></div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4">
        {user && <div className="mt-4"><EnRouteCard userId={user.id} /></div>}
        {/* Personnel : salutation et prochain voyage */}
        {user && (
          <section className="mt-4">
            <p className="font-display text-xl font-extrabold text-ink">Bonjour {user.name.split(" ")[0]} 👋</p>
            {nextTrip ? (
              <Link href="/mes-voyages" className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-orange/20 p-4 ring-1 ring-orange/50">
                <span className="min-w-0">
                  <span className="block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Votre prochain voyage</span>
                  <span className="block truncate font-display text-lg font-extrabold text-ink">{nextTrip.o} → {nextTrip.d}</span>
                  <span className="block text-sm font-semibold text-ink-soft">{fmtDayShort(new Date(nextTrip.depart_at))} à {fmtTime(new Date(nextTrip.depart_at))}{nextTrip.seats ? ` · siège ${nextTrip.seats}` : ""}</span>
                </span>
                <span className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-extrabold text-orange">Mon billet</span>
              </Link>
            ) : (
              <p className="mt-1 text-sm text-ink-soft">Où partez-vous bientôt ? Cherchez un trajet ci-dessus.</p>
            )}
          </section>
        )}

        {/* Bandeau */}
        <section className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-r from-moss to-forest text-white shadow-xl shadow-ink/15">
          <img src="/images/limbe.webp" alt="" className="absolute inset-y-0 right-0 h-full w-3/5 object-cover" />
          <span className="absolute inset-0 bg-gradient-to-r from-moss via-moss/80 to-transparent" />
          <div className="relative max-w-[65%] p-5 sm:p-8">
            <h1 className="font-display text-2xl font-extrabold leading-tight sm:text-4xl">Découvrez le <span className="block text-orange">Cameroun</span></h1>
            <p className="mt-1 text-sm font-semibold italic text-white/90">et voyagez en toute sérénité</p>
            <Link href="/destinations" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-orange px-5 text-sm font-extrabold text-ink">Explorer les destinations <span aria-hidden>→</span></Link>
          </div>
        </section>

        {/* Accès rapides */}
        <section className="mt-5 grid grid-cols-4 gap-2 sm:gap-4">
          {TILES.map((t) => {
            const body = (
              <>
                <span className="text-3xl sm:text-4xl" aria-hidden>{t.emoji}</span>
                <span className="mt-1 block text-[12px] font-extrabold leading-tight text-ink sm:text-sm">{t.title}</span>
                <span className="block text-[10px] font-semibold text-ink-soft sm:text-xs">{t.sub}</span>
              </>
            );
            return t.href ? (
              <Link key={t.title} href={t.href} className={`flex flex-col items-center rounded-2xl p-3 text-center transition active:scale-95 ${t.tone}`}>{body}</Link>
            ) : (
              <div key={t.title} className={`flex flex-col items-center rounded-2xl p-3 text-center opacity-80 ${t.tone}`}>{body}</div>
            );
          })}
        </section>

        {/* Destinations */}
        <section className="mt-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-ink">📍 Destinations populaires</h2>
            <Link href="/destinations" className="text-sm font-extrabold text-forest">Voir tout →</Link>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
            {popular.map((c) => {
              const price = priceByCity.get(c.name);
              return (
                <Link key={c.id} href={`/recherche?to=${encodeURIComponent(c.name)}`} className="card-lift group relative h-44 w-36 shrink-0 overflow-hidden rounded-2xl bg-forest sm:h-56 sm:w-52">
                  <img src={cityImage(c.name)} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                  <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />
                  <span className="absolute inset-x-3 bottom-3 text-white">
                    <span className="block font-display text-base font-extrabold">📍 {c.name}</span>
                    <span className="block text-xs font-bold text-white/90">{price ? `Bus dès ${fcfa(price)}` : "Départs bientôt"}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Comment ça marche */}
        <section className="mt-8">
          <h2 className="font-display text-xl font-extrabold text-ink">Réservez en 3 étapes</h2>
          <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
            {[
              ["/images/etape-1.webp", "object-[50%_30%]", "1. Choisissez depuis chez vous", "Trajet, siège et guichet : tout se fait sur votre téléphone, même depuis le canapé."],
              ["/images/etape-2.webp", "object-[50%_45%]", "2. Recevez votre billet QR", "Il reste dans l'application et s'ouvre sans chercher, même avec peu de réseau."],
              ["/images/etape-3.webp", "object-[78%_50%]", "3. Scannez et montez", "À la gare, le contrôleur scanne votre QR : plus de papier, plus de place vendue deux fois."],
            ].map(([src, pos, title, text]) => (
              <article key={title} className="card-lift w-[78%] shrink-0 snap-center overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm sm:w-[46%] lg:w-auto">
                <img src={src} alt={title} loading="lazy" className={`aspect-[3/4] w-full object-cover ${pos}`} />
                <div className="p-4"><p className="font-display text-base font-extrabold text-ink">{title}</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</p></div>
              </article>
            ))}
          </div>
        </section>

        {/* Le Cameroun en images */}
        <section className="mt-8">
          <h2 className="font-display text-xl font-extrabold text-ink">Le voyage, de bout en bout</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(PARTNERS ? [
              ["/images/bus.webp", "Voyagez sereinement", "Bus interurbains", "/recherche"],
              ["/images/hotel.webp", "Dormez en confort", "Hôtels partenaires", "/hotels"],
              ["/images/restaurant.webp", "Mangez avec vue", "Restaurants aux arrêts", "/restaurants"],
              ["/images/cascade.webp", "Explorez", "Excursions et activités", "/offres?type=activite"],
            ] : [
              ["/images/bus.webp", "Voyagez sereinement", "Bus interurbains", "/recherche"],
              ["/images/etape-1.webp", "Réservez chez vous", "Depuis votre téléphone", "/recherche"],
              ["/images/etape-2.webp", "Votre billet QR", "Toujours dans votre poche", "/mes-voyages"],
              ["/images/etape-3.webp", "Embarquez en un scan", "Contrôle rapide à bord", "/securite"],
            ]).map(([src, title, sub, href]) => (
              <Link key={title} href={href} className="group relative aspect-[4/5] overflow-hidden rounded-3xl bg-forest">
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
                <span className="absolute inset-x-3 bottom-3 text-white"><span className="block font-display text-base font-extrabold leading-tight">{title}</span><span className="block text-xs font-semibold text-white/85">{sub}</span></span>
              </Link>
            ))}
          </div>
        </section>

        {/* Fidélité */}
        <section className="relative mt-6 overflow-hidden rounded-3xl bg-gradient-to-r from-moss to-forest p-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-5xl" aria-hidden>👑</span>
              <div><p className="font-display text-lg font-extrabold">Afrivoyage <span className="text-orange">Loyalty</span></p><p className="text-sm font-semibold text-white/90">Voyagez plus, gagnez plus !</p></div>
            </div>
            <Link href="/fidelite" className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-orange px-5 text-sm font-extrabold text-ink">Découvrir →</Link>
          </div>
        </section>

        {/* À la une */}
        {PARTNERS && featured.length > 0 && (
          <section className="mt-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-ink">🏨 Hôtels à la une</h2>
              <Link href="/hotels" className="text-sm font-extrabold text-forest">Voir tout →</Link>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((p) => (
                <Link key={p.id} href={`/partenaires/${p.slug}`} className="flex gap-3 rounded-2xl border border-ink/10 bg-white p-2 shadow-sm">
                  <img src={p.image ?? "/images/hotel.webp"} alt="" loading="lazy" className="h-28 w-28 shrink-0 rounded-xl object-cover" />
                  <span className="flex min-w-0 flex-1 flex-col justify-between py-1">
                    <span>
                      <span className="block truncate font-display text-base font-extrabold text-ink">{p.name}</span>
                      <span className="block truncate text-xs text-ink-soft">📍 {p.city}{p.address ? `, ${p.address}` : ""}</span>
                      <span className="block text-xs font-bold text-ink">★ {p.rating.toFixed(1)} <span className="font-medium text-ink-soft">({p.reviewCount} avis)</span></span>
                    </span>
                    <span className="flex items-end justify-between gap-2">
                      <span className="font-display text-lg font-extrabold text-danger">{fcfa(p.priceFromFcfa)}<span className="text-[11px] font-semibold text-ink-soft"> / nuit</span></span>
                      <span className="rounded-full bg-forest px-4 py-2 text-xs font-extrabold text-white">Réserver →</span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Raccourcis professionnels, bien visibles */}
        {user?.role === "admin" && (
          <Link href="/admin" className="mt-7 flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white"><span className="font-display font-extrabold">⚙️ Administration</span><span className="text-orange">Ouvrir →</span></Link>
        )}
        {user?.role === "agency" && (
          <Link href="/agence" className="mt-7 flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white"><span className="font-display font-extrabold">🚌 Mon agence</span><span className="text-orange">Ouvrir →</span></Link>
        )}
        {user?.role !== "agency" && (
          <section className="mt-7">
            <h2 className="font-display text-xl font-extrabold text-ink">🤝 Devenir partenaire</h2>
            <p className="mt-1 text-sm text-ink-soft">Gratuit à l&apos;inscription. Chaque profil est vérifié avant publication.</p>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["🚌", "Mon agence", "Vendre mes billets de bus", "/connexion?mode=agency"],
                ...(PARTNERS ? [["🏨", "Mon hôtel", "Recevoir des réservations", "/hotels#partenariat"], ["🍽️", "Mon restaurant", "Commandes aux arrêts du bus", "/restaurants#partenariat"], ["🧭", "Mes offres", "Activités, circuits, logements", "/offres/proposer"]] : []),
              ].map(([emoji, title, sub, href]) => (
                <Link key={title} href={href} className="rounded-2xl border border-ink/10 bg-white p-4 shadow-sm transition active:scale-95">
                  <span className="text-3xl" aria-hidden>{emoji}</span>
                  <span className="mt-1 block font-display text-sm font-extrabold text-ink">Inscrire {title.toLowerCase()}</span>
                  <span className="block text-xs text-ink-soft">{sub}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Confiance */}
        <section className="mt-7 grid grid-cols-4 gap-1 rounded-2xl bg-sand p-3 text-center">
          {TRUST.map(([emoji, label]) => (
            <div key={label} className="px-1"><span className="text-2xl" aria-hidden>{emoji}</span><span className="mt-1 block text-[11px] font-extrabold leading-tight text-ink">{label}</span></div>
          ))}
        </section>
      </div>
    </div>
  );
}
