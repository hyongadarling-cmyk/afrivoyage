import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";

export type PartnerStats = {
  pending: number;
  confirmed: number;
  refused: number;
  cancelled: number;
  grossAll: number;
  netAll: number;
  gross30: number;
  net30: number;
  count30: number;
  clients: number;
  repeatClients: number;
  upcoming: Array<{ ref: string; guest: string; phone: string; label: string; checkIn: string; amount: number }>;
  topLabels: Array<{ label: string; n: number }>;
  week: Array<{ day: string; n: number }>;
};

export async function partnerStats(partnerId: number): Promise<PartnerStats> {
  const all = await db.select().from(orders).where(eq(orders.partnerId, partnerId));
  const since = new Date(Date.now() - 30 * 86400000);
  const ok = all.filter((o) => o.status === "confirme");
  const ok30 = ok.filter((o) => o.createdAt >= since);
  const net = (list: typeof ok) => list.reduce((t, o) => t + o.amount - o.commissionFcfa, 0);
  const gross = (list: typeof ok) => list.reduce((t, o) => t + o.amount, 0);
  const byUser = new Map<number, number>();
  ok.forEach((o) => byUser.set(o.userId, (byUser.get(o.userId) ?? 0) + 1));
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = ok
    .filter((o) => String(o.meta?.checkIn ?? "") >= today && o.meta?.checkIn)
    .sort((a, b) => String(a.meta?.checkIn).localeCompare(String(b.meta?.checkIn)))
    .slice(0, 8)
    .map((o) => ({
      ref: o.ref,
      guest: String(o.meta?.guestName ?? ""),
      phone: String(o.meta?.guestPhone ?? ""),
      label: o.label,
      checkIn: String(o.meta?.checkIn ?? ""),
      amount: o.amount,
    }));
  const labelCount = new Map<string, number>();
  ok.forEach((o) => labelCount.set(o.label, (labelCount.get(o.label) ?? 0) + o.quantity));
  const topLabels = [...labelCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([label, n]) => ({ label, n }));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { day: d.toLocaleDateString("fr-FR", { weekday: "short" }), n: ok.filter((o) => o.createdAt.toISOString().slice(0, 10) === key).length };
  });
  return {
    pending: all.filter((o) => o.status === "en_attente").length,
    confirmed: ok.length,
    refused: all.filter((o) => o.status === "refuse").length,
    cancelled: all.filter((o) => o.status === "annulee").length,
    grossAll: gross(ok),
    netAll: net(ok),
    gross30: gross(ok30),
    net30: net(ok30),
    count30: ok30.length,
    clients: byUser.size,
    repeatClients: [...byUser.values()].filter((n) => n > 1).length,
    upcoming,
    topLabels,
    week,
  };
}
