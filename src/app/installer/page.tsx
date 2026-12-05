import { headers } from "next/headers";
import Link from "next/link";
import QRCode from "qrcode";
import type { Metadata } from "next";
import { InstallButton } from "@/components/InstallApp";
import { Reveal } from "@/components/Reveal";
import { SectionTitle } from "@/components/Shared";
import { AfriMark, BellIcon, CheckIcon, LockIcon, PhoneIcon, QrIcon, ShieldIcon, WalletIcon } from "@/components/Icons";
import { platformStats } from "@/lib/data";
import { networkVolumes } from "@/lib/partners";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Installer & télécharger AfriVoyage",
  description:
    "AfriVoyage est une application web installable (PWA) : ajoutez-la à votre écran d'accueil Android, iPhone ou ordinateur, sans passer par les stores.",
};

export default async function InstallPage() {
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  const appUrl = `${proto}://${host}/`;
  const qr = await QRCode.toString(appUrl, {
    type: "svg",
    margin: 1,
    width: 300,
    errorCorrectionLevel: "M",
    color: { dark: "#14201a", light: "#ffffff" },
  });
  const [stats, volumes] = await Promise.all([platformStats(), networkVolumes()]);

  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-forest to-moss text-sand lg:rounded-none">
        <div
          className="pointer-events-none absolute inset-0 opacity-75"
          style={{
            backgroundImage:
              "radial-gradient(90% 80% at 10% 0%, rgba(255,110,0,.36) 0%, transparent 58%), radial-gradient(70% 70% at 92% 14%, rgba(17,101,48,.6) 0%, transparent 60%)",
          }}
        />
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.13]" />
        <div className="relative mx-auto grid max-w-[1240px] gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
              <AfriMark className="h-4 w-4" /> Application web installable (PWA)
            </p>
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-paper sm:text-5xl">
              Téléchargez AfriVoyage, <span className="shimmer-text">sans passer par les stores</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-sand/70">
              AfriVoyage s'installe directement depuis votre navigateur : icône sur l'écran d'accueil, ouverture plein
              écran, raccourcis vers la recherche de trajets, mes billets, l'assistante IA et la console agence. Vos
              billets QR restent lisibles même sans réseau.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <InstallButton label="Installer AfriVoyage" />
              <a
                href={appUrl}
                className="inline-flex items-center gap-2 rounded-full border border-sand/30 px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:border-gold hover:text-gold"
              >
                <PhoneIcon className="h-4 w-4" /> Ouvrir l'application
              </a>
            </div>

            <div className="mt-8 rounded-[24px] border border-sand/15 bg-sand/6 p-5 backdrop-blur">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sand/55">Lien de téléchargement</p>
              <p className="mt-2 break-all font-mono text-lg font-extrabold text-gold">{appUrl}</p>
              <p className="mt-2 text-xs text-sand/55">
                À ouvrir sur le téléphone du voyageur ou sur le poste du guichet agence. Ce lien fonctionne hors connexion
                une fois l'application installée (les billets déjà chargés restent disponibles).
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-5">
            <div className="rounded-[30px] border border-sand/15 bg-paper p-5 text-center shadow-[0_40px_90px_-50px_rgba(0,0,0,.9)]">
              <p className="flex items-center justify-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
                <QrIcon className="h-4 w-4 text-orange" /> Scannez pour installer
              </p>
              <div className="mt-3 flex justify-center" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-3 font-display text-sm font-extrabold text-ink">AfriVoyage</p>
              <p className="text-[11px] text-ink-soft">Caméra → ouvrir le lien → Installer</p>
            </div>

            <div className="grid w-full gap-3 sm:grid-cols-3">
              {[
                { value: `${stats.agencies}`, label: "agences" },
                { value: `${stats.trips}`, label: "départs" },
                { value: `${volumes.hotels + volumes.restaurants}`, label: "partenaires" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-sand/14 bg-sand/6 p-4 text-center">
                  <p className="font-display text-2xl font-extrabold text-paper">{item.value}</p>
                  <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-sand/55">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 lg:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Mode d'emploi"
            title={
              <>
                Trois gestes pour l'avoir <span className="text-orange">dans la poche</span>
              </>
            }
            text="Aucun téléchargement lourd, aucune mise à jour par les stores : l'application se met à jour toute seule à chaque ouverture."
          />
        </Reveal>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {[
            {
              os: "Android (Chrome, Samsung Internet, Opera)",
              steps: [
                "Ouvrez le lien de téléchargement dans le navigateur.",
                "Touchez le menu ⋮ en haut à droite.",
                "Choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil ».",
                "Confirmez : l'icône AfriVoyage apparaît avec vos applications.",
              ],
            },
            {
              os: "iPhone / iPad (Safari)",
              steps: [
                "Ouvrez le lien dans Safari (obligatoire pour l'installation).",
                "Touchez le bouton Partager ⎋ en bas de l'écran.",
                "Faites défiler et touchez « Sur l'écran d'accueil ».",
                "Touchez « Ajouter » : AfriVoyage s'ouvre en plein écran, sans barre du navigateur.",
              ],
            },
            {
              os: "Ordinateur (Chrome, Edge, Brave)",
              steps: [
                "Ouvrez le lien dans le navigateur.",
                "Cliquez sur l'icône d'installation ⊕ à droite dans la barre d'adresse.",
                "Cliquez sur « Installer ».",
                "AfriVoyage s'ouvre dans sa propre fenêtre, avec un raccourci dans le menu Démarrer.",
              ],
            },
          ].map((platform, index) => (
            <Reveal key={platform.os} delay={index * 90}>
              <div className="h-full rounded-[26px] border border-ink/12 bg-paper p-6">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest/10 text-forest">
                  <PhoneIcon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 font-display text-base font-extrabold leading-snug">{platform.os}</h2>
                <ol className="mt-4 space-y-2.5">
                  {platform.steps.map((step, stepIndex) => (
                    <li key={step} className="flex gap-2.5 text-sm leading-snug text-ink-soft">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-clay text-[10px] font-extrabold">
                        {stepIndex + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <Reveal>
            <div className="rounded-[28px] border border-ink/12 bg-paper p-7">
              <h2 className="font-display text-xl font-extrabold">Ce que l'app installée contient</h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {[
                  { icon: QrIcon, title: "Mes billets QR", text: "Accessibles hors connexion une fois chargés, présentables au scan même sans réseau." },
                  { icon: WalletIcon, title: "Paiement Mobile Money", text: "MTN MoMo, Orange Money et carte, avec reçu SMS." },
                  { icon: BellIcon, title: "Rappels & alertes", text: "Rappel 24 h avant le départ, place libérée en liste d'attente, arrivée en ville." },
                  { icon: ShieldIcon, title: "Bouton SOS discret", text: "Position GPS envoyée aux secours et à votre contact de confiance." },
                  { icon: PhoneIcon, title: "Raccourcis d'icône", text: "Appui long sur l'icône : recherche, billets, IA, console agence, hôtels." },
                  { icon: LockIcon, title: "Session conservée", text: "Vous restez connecté d'une ouverture à l'autre, comme une application native." },
                ].map((item) => (
                  <li key={item.title} className="flex gap-3 rounded-2xl border border-ink/10 bg-sand/40 p-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-paper text-orange">
                      <item.icon className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-extrabold">{item.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/" className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember">
                  Ouvrir AfriVoyage
                </Link>
                <Link href="/connexion" className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-2.5 font-display text-sm font-extrabold transition hover:border-forest hover:text-forest">
                  Créer un compte
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={90}>
            <div className="space-y-5">
              <div className="rounded-[28px] border border-forest/25 bg-forest/8 p-7">
                <h2 className="font-display text-xl font-extrabold text-forest">Version & mises à jour</h2>
                <dl className="mt-4 space-y-2.5 text-sm">
                  {[
                    { label: "Version", value: "1.4.0 — « Réseaux & zones »" },
                    { label: "Taille initiale", value: "≈ 1,2 Mo (aucune installation lourde)" },
                    { label: "Mises à jour", value: "Automatiques à chaque ouverture" },
                    { label: "Plateformes", value: "Android, iOS, iPadOS, Windows, macOS, Linux" },
                    { label: "Langues", value: "Français (anglais en V3)" },
                  ].map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-forest/15 pb-2 last:border-0">
                      <dt className="text-ink-soft">{row.label}</dt>
                      <dd className="text-right font-display font-extrabold text-ink">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-[28px] border border-ink/12 bg-ink p-7 text-sand">
                <h2 className="font-display text-lg font-extrabold text-paper">Pour les agences</h2>
                <p className="mt-2 text-sm leading-relaxed text-sand/70">
                  Installez AfriVoyage sur le poste du guichet et sur le téléphone du contrôleur : la validation des QR se
                  fait en un scan, même dans une zone à connexion instable. Chaque guichet (ville + zone) dispose de son
                  propre point d'embarquement identifiable.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-sand/70">
                  {["Console agence en plein écran", "Scan QR hors ligne puis synchronisation", "Un guichet par ville et par zone"].map((item) => (
                    <li key={item} className="flex gap-2">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="/agence" className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper transition hover:bg-ember">
                  Ouvrir la console agence
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
