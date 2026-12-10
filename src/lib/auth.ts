import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

/* Sans SESSION_SECRET en production, on dérive un secret propre à la base de données plutôt qu'un secret public. */
const SECRET =
  process.env.SESSION_SECRET ??
  (process.env.NODE_ENV === "production" && process.env.DATABASE_URL
    ? createHash("sha256").update(`afrivoyage-session:${process.env.DATABASE_URL}`).digest("hex")
    : "afrivoyage-cm-2026-session-secret");
const COOKIE = "av_session";

export function hashPassword(password: string): string {
  const salt = randomBytes(10).toString("hex");
  const derived = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export async function createSession(userId: number, role: string): Promise<void> {
  const cookieStore = await cookies();
  const payload = `${userId}.${role}`;
  cookieStore.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE);
}

export async function currentUserId(): Promise<number | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [id, role, signature] = parts;
  if (sign(`${id}.${role}`) !== signature) return null;
  const numeric = Number(id);
  if (!Number.isFinite(numeric)) return null;
  return numeric;
}

export type SessionUser = typeof users.$inferSelect;

export async function currentUser(): Promise<SessionUser | null> {
  const id = await currentUserId();
  if (!id) return null;
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}
