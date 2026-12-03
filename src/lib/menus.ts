/* Menus proposés par défaut quand un restaurant n'a pas encore saisi les siens.
   Le prix est toujours recalculé côté serveur : le téléphone n'envoie que le nom du plat. */
export const DEFAULT_MENUS = [
  { label: "Menu du jour (poisson braisé + bâton de manioc)", delta: 0 },
  { label: "Poulet DG + jus de bissap", delta: 500 },
  { label: "Ndolé + plantain mûr", delta: -500 },
  { label: "Brochettes + pain + eau", delta: -1500 },
];

export function mealPrice(partner: { priceFromFcfa: number; offers?: Array<{ name: string; priceFcfa: number }> | null }, label: string): number | null {
  if (partner.offers && partner.offers.length) {
    const offer = partner.offers.find((o) => o.name === label);
    return offer ? offer.priceFcfa : null;
  }
  const menu = DEFAULT_MENUS.find((m) => m.label === label);
  return menu ? Math.max(1000, partner.priceFromFcfa + menu.delta) : null;
}
