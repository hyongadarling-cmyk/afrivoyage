import { PARTNERS } from "@/lib/features";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { MobileNav, UserMenu } from "@/components/UserMenu";
import { ActiveLink } from "@/components/Reveal";
import { BottomNav } from "@/components/BottomNav";
import { partnerOfOwner } from "@/lib/partners";
import { unreadCount } from "@/lib/chat";

export async function SiteHeader() {
  const user = await currentUser();
  const hasPartner = user ? Boolean(await partnerOfOwner(user.id).catch(() => null)) : false;
  const unread = user ? await unreadCount(user.id).catch(() => 0) : 0;
  const lite = user
    ? {
        id: user.id,
        name: user.name,
        role: user.role,
        email: user.email,
        agencyId: user.agencyId,
        frequentMember: user.frequentMember,
        loyaltyPoints: user.loyaltyPoints,
      }
    : null;

  return (
    <>
    <BottomNav role={user?.role ?? null} signedIn={Boolean(user)} hasPartner={hasPartner} unread={unread} />
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-sand/85 backdrop-blur-xl">
      <div className="kente h-1 w-full opacity-90" />
      <div className="mx-auto flex max-w-[1240px] items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <img src="/icons/logo-96.png?v=2" alt="" width={40} height={40} className="h-10 w-10 rounded-xl transition-transform duration-500 group-hover:rotate-6" />
          <span className="leading-none">
            <span className="block font-display text-lg font-extrabold tracking-tight text-ink">
              Afri<span className="text-orange">Voyage</span>
            </span>
            <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-soft">
              Cameroun · Bus & Mobile Money
            </span>
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-5 text-[13px] xl:flex">
          <ActiveLink href="/recherche">Trajets</ActiveLink>
          <ActiveLink href="/agences">Agences</ActiveLink>
          {PARTNERS && <ActiveLink href="/hotels">Hôtels</ActiveLink>}
          {PARTNERS && <ActiveLink href="/restaurants">Restaurants</ActiveLink>}
          <ActiveLink href="/evenements">Événements</ActiveLink>
          <ActiveLink href="/securite">Sécurité</ActiveLink>
          <ActiveLink href="/assistant">AfriVoyage IA</ActiveLink>
          <ActiveLink href="/mes-voyages">Mes voyages</ActiveLink>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-4">
          <div className="hidden lg:block">
            <UserMenu user={lite} />
          </div>
          <MobileNav user={lite} />
        </div>
      </div>
    </header>
    </>
  );
}
