"use client";

import { PARTNERS } from "@/lib/features";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ChatIcon, BusIcon, GaugeIcon, PinIcon, QrIcon, SearchIcon, UsersIcon, WalletIcon } from "@/components/Icons";

type Item = { href: string; label: string; hint?: string };
type Tab = { label: string; icon: ReactNode; href?: string; sheet?: "stay" | "menu"; badge?: boolean };
type Section = { title: string; items: Item[] };

const ic = "h-5 w-5";
const HomeIcon = () => <svg viewBox="0 0 24 24" className={ic} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-8 9 8M5 10v10h14V10" /></svg>;
const TicketIcon = () => <svg viewBox="0 0 24 24" className={ic} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3zM14 6v12" /></svg>;
const BedIcon = () => <svg viewBox="0 0 24 24" className={ic} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" /><circle cx="7" cy="11" r="1.5" /></svg>;
const HeartIcon = () => <svg viewBox="0 0 24 24" className={ic} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21z" /></svg>;
const MenuIcon = () => <svg viewBox="0 0 24 24" className={ic} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>;

const STAY_ALL: Item[] = [
  { href: "/hotels", label: "Hôtels", hint: "Dormir à l'arrivée" },
  { href: "/restaurants", label: "Restaurants", hint: "Aux arrêts du bus" },
  { href: "/offres?type=hebergement", label: "Appartements & logements", hint: "Meublés, résidences" },
  { href: "/offres?type=activite", label: "Activités & excursions", hint: "Plages, cascades, visites" },
  { href: "/offres?type=circuit", label: "Voyages organisés", hint: "Circuits et séjours" },
  { href: "/offres?type=transport", label: "Chauffeurs & locations", hint: "Transferts, voitures" },
  { href: "/evenements", label: "Événements", hint: "Concerts, fêtes, voyages" },
];
const STAY: Item[] = PARTNERS ? STAY_ALL : STAY_ALL.filter((i) => i.href === "/evenements");

function tabsFor(role: string | null): Tab[] {
  if (role === "agency") {
    return [
      { label: "Console", href: "/agence", icon: <GaugeIcon className={ic} /> },
      { label: "Guichet", href: "/agence?tab=tools&section=guichet", icon: <WalletIcon className={ic} /> },
      { label: "Scanner", href: "/embarquement", icon: <QrIcon className={ic} /> },
      { label: "Messages", href: "/messages", icon: <ChatIcon className={ic} />, badge: true },
      { label: "Menu", sheet: "menu", icon: <MenuIcon /> },
    ];
  }
  return [
    { label: "Accueil", href: "/", icon: <HomeIcon /> },
    { label: "Mes voyages", href: "/mes-voyages", icon: <TicketIcon /> },
    { label: "Favoris", href: "/favoris", icon: <HeartIcon /> },
    { label: "Messages", href: "/messages", icon: <ChatIcon className={ic} />, badge: true },
    { label: "Plus", sheet: "menu", icon: <MenuIcon /> },
  ];
}

function menuSections(role: string | null, hasPartner: boolean, signedIn: boolean): Section[] {
  const sections: Section[] = [{ title: "Navigation", items: [{ href: "/", label: "Accueil" }, { href: "/destinations", label: "Destinations" }] }];
  if (role === "agency") {
    sections.push({
      title: "Mon agence",
      items: [
        { href: "/agence", label: "Tableau de bord" },
        { href: "/agence?tab=tools&section=guichet", label: "Vente au guichet", hint: "Espèces, siège bloqué" },
        { href: "/agence?tab=tools&section=serie", label: "Départs en série & import" },
        { href: "/embarquement", label: "Embarquement (scan QR)" },
        { href: "/agence?tab=bookings", label: "Réservations" },
        { href: "/agence?tab=branches", label: "Guichets & quartiers" },
        { href: "/agence?tab=tools&section=retard", label: "Signaler un retard" },
        { href: "/agence?tab=tools&section=dossier", label: "Dossier de vérification" },
        { href: "/agence?tab=tools&section=argent", label: "Mes reversements", hint: "Ventes en ligne à recevoir" },
        { href: "/agence?tab=billing", label: "Abonnement & boost" },
      ],
    });
  }
  if (role === "admin") {
    sections.push({
      title: "Administration",
      items: [
        { href: "/admin", label: "Aperçu" },
        { href: "/admin?tab=agences", label: "Agences à valider" },
        { href: "/admin?tab=partenaires", label: "Partenaires à valider" },
        { href: "/admin?tab=reservations", label: "Réservations" },
        { href: "/admin?tab=finances", label: "Finances & abonnements" },
        { href: "/admin?tab=villes", label: "Villes" },
      ],
    });
  }
  if (hasPartner && PARTNERS) sections.push({ title: "Mon établissement", items: [{ href: "/partenaire", label: "Modifier ma page, mes prix, mon menu", hint: "Bannière, chambres, commandes" }] });
  if (role !== "agency" && !hasPartner) {
    sections.push({
      title: "Devenir partenaire",
      items: [
        { href: "/connexion?mode=agency", label: "Inscrire mon agence de voyage", hint: "Vendre vos billets de bus" },
        ...(PARTNERS ? [{ href: "/hotels#partenariat", label: "Inscrire mon hôtel" }, { href: "/restaurants#partenariat", label: "Inscrire mon restaurant" }, { href: "/offres/proposer", label: "Proposer mes activités, circuits, logements" }] : []),
      ],
    });
  }
  sections.push({
    title: "Voyager",
    items: [
      { href: "/recherche", label: "Chercher un trajet" },
      { href: "/mes-voyages", label: "Mes billets" },
      { href: "/fidelite", label: "Fidélité", hint: "Vos points Loyalty" },
      { href: "/messages", label: "Messages", hint: "Agences et voyageurs" },
      { href: "/notifications", label: "Alertes", hint: "Confirmations et rappels" },
      { href: "/agences", label: "Agences de voyage" },
      { href: "/securite", label: "Sécurité & SOS" },
      { href: "/assistant", label: "AfriVoyage IA" },
    ],
  });
  sections.push({ title: PARTNERS ? "Séjour" : "Événements", items: STAY });
  sections.push({
    title: "Compte et aide",
    items: [
      signedIn ? { href: "/profil", label: "Mon profil" } : { href: "/connexion", label: "Se connecter / créer un compte" },
      { href: "/installer", label: "Installer l'application" },
      { href: "/legal/conditions", label: "Conditions d'utilisation" },
      { href: "/legal/confidentialite", label: "Confidentialité" },
      { href: "/legal/remboursement", label: "Annulation & remboursement" },
    ],
  });
  return sections;
}

const HIDDEN = ["/messages/", "/trajet/", "/partenaires/", "/connexion", "/bienvenue", "/paiement"];

export function BottomNav({ role, signedIn, hasPartner, unread = 0 }: { role: string | null; signedIn: boolean; hasPartner: boolean; unread?: number }) {
  const pathname = usePathname();
  const [sheet, setSheet] = useState<"stay" | "menu" | null>(null);
  const [search, setSearch] = useState("");
  useEffect(() => {
    setSearch(window.location.search);
    setSheet(null);
  }, [pathname]);

  if (HIDDEN.some((p) => pathname.startsWith(p))) return null;
  const tabs = tabsFor(role);
  const current = `${pathname}${search}`;
  const isActive = (href?: string) => {
    if (!href) return false;
    const [path, query] = href.split("?");
    if (!query) return pathname === path && !(role && ["agency", "admin"].includes(role) && search.includes("tab="));
    return pathname === path && current.includes(query.split("&")[0]);
  };
  const stayActive = STAY.some((i) => pathname.startsWith(i.href));
  const items = sheet === "stay" ? [{ title: PARTNERS ? "Séjour" : "Événements", items: STAY }] : sheet === "menu" ? menuSections(role, hasPartner, signedIn) : [];

  return (
    <>
      {sheet && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
          <button type="button" aria-label="Fermer" className="absolute inset-0 bg-ink/45" onClick={() => setSheet(null)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[78vh] overflow-y-auto rounded-t-3xl bg-paper p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink/15" />
            {items.map((section) => (
              <section key={section.title} className="mb-4">
                <h2 className="mb-1.5 px-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{section.title}</h2>
                <div className="grid gap-1">
                  {section.items.map((item) => (
                    <Link key={item.href + item.label} href={item.href} onClick={() => { setSheet(null); setSearch(item.href.includes("?") ? `?${item.href.split("?")[1]}` : ""); }} className="rounded-xl bg-sand/60 px-3 py-2.5 active:bg-orange/15">
                      <span className="block text-sm font-extrabold text-ink">{item.label}</span>
                      {item.hint && <span className="block text-[11px] text-ink-soft">{item.hint}</span>}
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-[70] border-t border-ink/10 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((tab) => {
            const active = tab.sheet ? sheet === tab.sheet || (tab.sheet === "stay" && stayActive && !sheet) : isActive(tab.href);
            const cls = `flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${active ? "text-orange" : "text-ink-soft"}`;
            return (
              <li key={tab.label}>
                {tab.href ? (
                  <Link href={tab.href} onClick={() => { setSheet(null); setSearch(tab.href!.includes("?") ? `?${tab.href!.split("?")[1]}` : ""); }} className={cls} aria-current={active ? "page" : undefined}>
                    <span className="relative">
                      {tab.icon}
                      {tab.badge && unread > 0 && <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-extrabold text-white">{unread > 9 ? "9+" : unread}</span>}
                    </span>
                    {tab.label}
                  </Link>
                ) : (
                  <button type="button" onClick={() => setSheet(sheet === tab.sheet ? null : tab.sheet!)} className={cls} aria-expanded={sheet === tab.sheet}>
                    {tab.icon}
                    {tab.label}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
