import type { Metadata } from "next";
import { AssistantChat } from "@/components/AssistantChat";
import { Reveal } from "@/components/Reveal";
import { Pill } from "@/components/Shared";
import { ChatIcon, RouteIcon, SparkIcon } from "@/components/Icons";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AfriVoyage IA — conseillère de voyage intelligente",
  description:
    "Une assistante qui comprend le français naturel, compare les trajets, les prix, le confort et les scores de sécurité, et vous accompagne jusqu'à la réservation.",
};

export default async function AssistantPage() {
  const user = await currentUser();
  const memory = user
    ? [
        user.seatPreference ? `Siège préféré : ${user.seatPreference}` : null,
        user.favoriteAgency ? `Agence favorite : ${user.favoriteAgency}` : null,
        user.language === "en" ? "Langue : anglais" : "Langue : français",
        user.frequentMember ? "Statut Voyageur fréquent actif" : null,
        user.trustedContactName ? `Contact de confiance : ${user.trustedContactName}` : null,
      ].filter((item): item is string => Boolean(item))
    : [];

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8 max-w-3xl">
        <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-orange">
          <ChatIcon className="h-4 w-4" /> Agent voyage intelligent
        </p>
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
          AfriVoyage IA, <span className="text-forest">une vraie conseillère</span> — pas un chatbot
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft">
          Elle comprend des phrases naturelles, cherche les trajets, compare prix, horaires, durée et services, retient vos
          préférences et vous accompagne jusqu'à la réservation. Donnez-lui une contrainte d'arrivée : elle raisonne à
          partir des horaires réels, de la durée du trajet et du score sécurité.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Pill tone="orange">Français naturel</Pill>
          <Pill tone="green">Horaires & prix en direct</Pill>
          <Pill tone="gold">Score sécurité par trajet</Pill>
          <Pill tone="sky">Mémoire des préférences</Pill>
        </div>
      </header>

      <AssistantChat memory={memory} />

      <section className="mt-16 grid gap-6 lg:grid-cols-3">
        {[
          {
            icon: RouteIcon,
            title: "L'agent qui raisonne sur votre contrainte",
            text: "« Je dois être à Yaoundé avant 9h demain. » → elle calcule la durée réelle du trajet, écarte les départs trop tardifs, et propose le bus qui arrive à temps avec le meilleur score sécurité.",
          },
          {
            icon: SparkIcon,
            title: "Des conseils, pas seulement des listes",
            text: "« Si vous partez à 6h, vous arriverez avant les embouteillages de l'entrée de ville. » Elle signale aussi les départs de nuit, les arrêts repas et les compensations de zone complète.",
          },
          {
            icon: ChatIcon,
            title: "Et bientôt la voix",
            text: "V3 : assistant vocal pour réserver sans écrire, traduction français / anglais, et une version dédiée aux agences pour gérer réservations, clients et statistiques à la voix.",
          },
        ].map((item, index) => (
          <Reveal key={item.title} delay={index * 90}>
            <div className="h-full rounded-[26px] border border-ink/12 bg-paper p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange/12 text-ember">
                <item.icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-display text-lg font-extrabold leading-snug">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.text}</p>
            </div>
          </Reveal>
        ))}
      </section>

      <Reveal>
        <blockquote className="mt-12 rounded-[30px] border border-forest/25 bg-forest/8 p-8">
          <p className="font-display text-xl font-extrabold leading-snug text-ink sm:text-2xl">
            « Si on construit bien cette IA, AfriVoyage ne sera pas juste une application de réservation, mais un véritable
            conseiller de voyage intelligent. C'est ce qui pourra la distinguer de nombreuses applications concurrentes. »
          </p>
          <footer className="mt-4 text-xs font-extrabold uppercase tracking-[0.18em] text-forest">
            Note de vision produit · AfriVoyage Cameroun
          </footer>
        </blockquote>
      </Reveal>
    </div>
  );
}

