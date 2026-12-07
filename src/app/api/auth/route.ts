import { eq } from "drizzle-orm";
import { DEMO } from "@/lib/demo";
import { db } from "@/db";
import { agencies, users } from "@/db/schema";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

/* Codes SMS de démonstration, conservés en mémoire le temps de la vérification. */
const otpStore = new Map<string, string>();

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, string>;
  const action = body.action;

  if (action === "logout") {
    await destroySession();
    return json({ ok: true });
  }

  if (action === "signup") {
    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const role = body.role === "agency" ? "agency" : "traveler";
    if (name.length < 2) return json({ error: "Indiquez votre nom complet." }, 400);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Adresse e-mail invalide." }, 400);
    if (password.length < 6) return json({ error: "Mot de passe : 6 caractères minimum." }, 400);
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length) return json({ error: "Un compte existe déjà avec cet e-mail." }, 409);

    let agencyId: number | null = null;
    if (role === "agency") {
      const agencyName = (body.agencyName ?? name).trim();
      const slug = agencyName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40);
      const [created] = await db
        .insert(agencies)
        .values({
          name: agencyName,
          slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
          tagline: body.tagline ?? "Nouvelle agence partenaire AfriVoyage",
          description: body.description ?? "Agence en cours de vérification KYC.",
          city: body.city ?? "Douala",
          initials: agencyName
            .split(" ")
            .map((w) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase(),
          color: "#116530",
          certified: false,
          verificationStatus: "incomplet",
          cautionFcfa: 500000,
          rating: 0,
          reviewCount: 0,
          punctuality: 75,
          safety: 75,
          satisfaction: 75,
          monthlyRank: null,
        })
        .returning({ id: agencies.id });
      agencyId = created.id;
    }

    const [user] = await db
      .insert(users)
      .values({
        name,
        email,
        phone: body.phone ?? null,
        passwordHash: hashPassword(password),
        role,
        agencyId,
        frequentMember: role === "traveler" ? false : false,
      })
      .returning();

    await createSession(user.id, user.role);
    return json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, agencyId },
      caution: role === "agency" ? "Caution numérique de 500 000 FCFA enregistrée : elle garantit les remboursements voyageurs." : undefined,
    });
  }

  if ((action === "oauth" || action === "otp-send" || action === "otp-verify") && !DEMO) {
    return json({ error: "Cette connexion n'est pas encore activée. Utilisez votre e-mail et votre mot de passe." }, 403);
  }

  if (action === "oauth") {
    const provider = ["google", "apple", "facebook"].includes(body.provider) ? body.provider : "google";
    const providerName =
      provider === "google" ? "Google" : provider === "apple" ? "Apple" : "Facebook";
    const name = (body.name ?? "").trim() || `Voyageur ${providerName}`;
    const email =
      (body.email ?? "").trim().toLowerCase() ||
      `${provider}.voyageur${Math.floor(Math.random() * 900 + 100)}@afrivoyage.cm`;
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    let user = existing[0];
    if (!user) {
      const [created] = await db
        .insert(users)
        .values({
          name,
          email,
          phone: body.phone ?? null,
          passwordHash: hashPassword(`${provider}:${Date.now()}`),
          role: body.role === "agency" ? "agency" : "traveler",
          authProvider: provider,
          selfieRef: provider === "apple" ? "SLF-FACE-ID" : null,
        })
        .returning();
      user = created;
    } else if (user.authProvider === "password") {
      await db.update(users).set({ authProvider: provider }).where(eq(users.id, user.id));
    }
    await createSession(user.id, user.role);
    return json({
      ok: true,
      provider,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, agencyId: user.agencyId },
      message: `Connexion ${providerName} réussie (flux OAuth simulé : branchez vos identifiants clients en production).`,
    });
  }

  if (action === "otp-send") {
    const phone = (body.phone ?? "").trim();
    if (phone.replace(/\D/g, "").length < 8) return json({ error: "Numéro de téléphone invalide." }, 400);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    otpStore.set(phone.replace(/\s/g, ""), code);
    return json({
      ok: true,
      message: `Code envoyé par SMS au ${phone} (démo : ${code}). Valable 5 minutes.`,
      demoCode: code,
    });
  }

  if (action === "otp-verify") {
    const phone = (body.phone ?? "").trim();
    const code = (body.code ?? "").trim();
    const expected = otpStore.get(phone.replace(/\s/g, ""));
    if (!expected || expected !== code) return json({ error: "Code SMS incorrect ou expiré." }, 401);
    otpStore.delete(phone.replace(/\s/g, ""));
    const existing = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    let user = existing[0];
    if (!user) {
      const [created] = await db
        .insert(users)
        .values({
          name: body.name?.trim() || `Voyageur ${phone.replace(/\D/g, "").slice(-4)}`,
          email: `${phone.replace(/\D/g, "")}@phone.afrivoyage.cm`,
          phone,
          passwordHash: hashPassword(`otp:${Date.now()}`),
          role: "traveler",
          authProvider: "otp",
        })
        .returning();
      user = created;
    }
    await createSession(user.id, user.role);
    return json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }

  if (action === "login") {
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = rows[0];
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return json({ error: "Identifiants incorrects." }, 401);
    }
    await createSession(user.id, user.role);
    return json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        agencyId: user.agencyId,
        frequentMember: user.frequentMember,
      },
    });
  }

  return json({ error: "Action inconnue." }, 400);
}
