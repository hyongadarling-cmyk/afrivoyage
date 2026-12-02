import type { Metadata } from "next";
import Link from "next/link";
import { BusIcon, CheckIcon, PhoneIcon, QrIcon, ShieldIcon, StarIcon, WalletIcon } from "@/components/Icons";
import { CITY_IMAGES } from "@/lib/media";
import { SeenMarker } from "@/components/SeenMarker";

export const metadata: Metadata = {
  title: "Découvrir AfriVoyage — Réservez votre bus au Cameroun",
  description:
    "Choisissez votre siège, payez par Mobile Money et voyagez avec un billet QR. Découvrez AfriVoyage puis créez votre compte gratuitement.",
};

const features = [
  { Icon: BusIcon, title: "Choisissez votre siège", text: "Plan du bus en direct : fenêtre, couloir, avant ou arrière, vous voyez ce qui est libre." },
  { Icon: WalletIcon, title: "Payez par Mobile Money", text: "MTN MoMo ou Orange Money, sans passer par la gare ni faire la queue." },
  { Icon: QrIcon, title: "Un billet QR sur votre téléphone", text: "Présentez-le à l'embarquement : validé en une seconde, impossible à perdre." },
  { Icon: ShieldIcon, title: "Voyagez en confiance", text: "Agences classées sur la ponctualité et la sécurité, avec les avis de vrais voyageurs." },
];

const steps = [
  { n: "1", title: "Cherchez", text: "Ville de départ, destination, date : les départs du jour s'affichent." },
  { n: "2", title: "Réservez", text: "Choisissez votre siège et payez en quelques secondes." },
  { n: "3", title: "Voyagez", text: "Montrez votre billet QR et installez-vous." },
];

const cities = ["Douala", "Yaoundé", "Kribi", "Bafoussam"];
const seats = ["x", "", "", "x", "", "x", "", "", "x", "", "", "x"];

export default function BienvenuePage() {
  return (
    <div className="overflow-x-hidden">
      <SeenMarker />
      {/* HERO */}
      <section className="relative isolate bg-moss text-sand">
        <img
          src="/hero-bg.webp"
          alt="Autocar AfriVoyage sur une route africaine"
          fetchPriority="high"
          decoding="async"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full w-full object-cover object-[50%_40%] opacity-70"
          style={{ WebkitMaskImage: "linear-gradient(to bottom,#000 70%,transparent)", maskImage: "linear-gradient(to bottom,#000 70%,transparent)" }}
        />
        <div className="mx-auto max-w-[1240px] px-4 pb-20 pt-14 text-center sm:px-6 lg:pb-28 lg:pt-20">
          <img src="/icons/icon-192.png" alt="AfriVoyage" width={72} height={72} className="mx-auto h-[72px] w-[72px] rounded-2xl shadow-xl" />
          <p className="mx-auto mt-6 inline-flex rounded-full border border-sand/25 bg-ink/30 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold backdrop-blur">
            Voyagez. Réservez. Explorez.
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl font-display text-[2.4rem] font-extrabold leading-[1.05] tracking-tight text-paper sm:text-6xl">
            Votre bus pour tout le Cameroun, <span className="text-orange">en quelques secondes</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-sand/80 sm:text-lg">
            Choisissez votre siège, payez par Mobile Money et voyagez avec un billet QR. Simple, rapide, sécurisé.
          </p>
          <div className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link href="/connexion?mode=signup" className="rounded-full bg-orange px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange/30 transition hover:bg-ember">
              Créer mon compte gratuit
            </Link>
            <Link href="/connexion" className="rounded-full border border-sand/40 bg-ink/30 px-7 py-3.5 text-sm font-extrabold text-paper backdrop-blur transition hover:bg-ink/50">
              Se connecter
            </Link>
          </div>
          <p className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs font-semibold text-sand/70">
            <span className="inline-flex items-center gap-1.5"><CheckIcon className="h-3.5 w-3.5 text-gold" /> Inscription gratuite</span>
            <span className="inline-flex items-center gap-1.5"><CheckIcon className="h-3.5 w-3.5 text-gold" /> Paiement Mobile Money</span>
            <span className="inline-flex items-center gap-1.5"><CheckIcon className="h-3.5 w-3.5 text-gold" /> Billet QR</span>
          </p>
        </div>
      </section>

      {/* APERÇU */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-orange">Un aperçu de l&apos;application</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Tout se passe sur votre téléphone</h2>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-ink/10 bg-paper p-5 shadow-xl shadow-ink/5">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-ink-soft">Exemple de départ</p>
            <div className="mt-3 flex items-center justify-between">
              <div><p className="font-display text-2xl font-extrabold text-ink">07:30</p><p className="text-xs text-ink-soft">Douala</p></div>
              <div className="flex-1 px-3"><div className="relative h-px bg-ink/20"><BusIcon className="absolute -top-2.5 left-1/2 h-5 w-5 -translate-x-1/2 bg-paper px-0.5 text-orange" /></div></div>
              <div className="text-right"><p className="font-display text-2xl font-extrabold text-ink">11:00</p><p className="text-xs text-ink-soft">Yaoundé</p></div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs font-bold text-forest"><ShieldIcon className="h-4 w-4" /> Bus VIP · Wi-Fi · Climatisé</div>
            <p className="mt-4 text-xs font-bold text-ink-soft">Choisissez votre siège</p>
            <div className="mt-2 grid w-fit grid-cols-4 gap-2">
              {seats.map((s, i) => (
                <span key={i} className={`h-8 w-8 rounded-lg border text-center text-[10px] font-bold leading-8 ${s === "x" ? "border-ink/10 bg-clay text-ink-soft/50" : i === 5 ? "border-orange bg-orange text-white" : "border-forest/30 bg-forest/10 text-forest"}`}>
                  {s === "x" ? "" : i + 1}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-3xl bg-moss p-5 text-sand shadow-xl shadow-ink/10">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-gold">Votre billet</p>
            <div className="mt-3 flex items-center gap-4">
              <div className="grid h-28 w-28 shrink-0 place-items-center rounded-2xl bg-paper"><QrIcon className="h-20 w-20 text-ink" /></div>
              <div>
                <p className="font-display text-xl font-extrabold text-paper">Douala → Yaoundé</p>
                <p className="mt-1 text-xs text-sand/70">Siège 6 · Embarquement 07:00</p>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-forest px-3 py-1 text-[11px] font-extrabold text-white"><CheckIcon className="h-3 w-3" /> Billet valide</p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 border-t border-sand/15 pt-4 text-xs text-sand/80"><PhoneIcon className="h-4 w-4 text-gold" /> Hors connexion : votre billet reste accessible</div>
          </div>
        </div>
      </section>

      {/* FONCTIONNALITÉS */}
      <section className="border-y border-ink/10 bg-clay/40">
        <div className="mx-auto grid max-w-[1240px] gap-5 px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:py-20">
          {features.map(({ Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-ink/10 bg-paper p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange/10 text-orange"><Icon className="h-6 w-6" /></span>
              <h3 className="mt-4 font-display text-lg font-extrabold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* DESTINATIONS */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-xl">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-orange">Destinations</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Partez où vous voulez</h2>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cities.map((city) => (
            <div key={city} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-clay">
              <img loading="lazy" decoding="async" src={CITY_IMAGES[city]} alt={`Ville de ${city}`} className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
              <p className="absolute bottom-3 left-4 font-display text-xl font-extrabold text-paper">{city}</p>
            </div>
          ))}
        </div>
      </section>

      {/* COMMENT ÇA MARCHE */}
      <section className="bg-ink text-sand">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-paper sm:text-4xl">Comment ça marche</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="rounded-2xl border border-sand/15 bg-paper/5 p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-orange font-display text-lg font-extrabold text-white">{s.n}</span>
                <h3 className="mt-4 font-display text-xl font-extrabold text-paper">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sand/75">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* APPEL FINAL */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 text-center sm:px-6 lg:py-24">
        <StarIcon className="mx-auto h-8 w-8 text-gold" />
        <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Prêt pour votre prochain voyage ?</h2>
        <p className="mx-auto mt-3 max-w-lg text-ink-soft">Créez votre compte en une minute et réservez votre premier billet.</p>
        <div className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <Link href="/connexion?mode=signup" className="rounded-full bg-orange px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange/30 transition hover:bg-ember">Créer mon compte gratuit</Link>
          <Link href="/connexion" className="rounded-full border border-ink/20 bg-paper px-7 py-3.5 text-sm font-extrabold text-ink transition hover:bg-clay">J&apos;ai déjà un compte</Link>
        </div>
        <p className="mt-6 text-sm text-ink-soft">Vous êtes une agence de transport ? <Link href="/connexion?mode=agency" className="font-extrabold text-forest underline">Rejoignez AfriVoyage</Link></p>
      </section>
    </div>
  );
}
