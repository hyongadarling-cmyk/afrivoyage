import { db } from "@/db";
import { notifications } from "@/db/schema";
import { sendPush } from "@/lib/push";

/* SMS / WhatsApp : branchés sur Twilio dès que les variables d'environnement existent.
   Sans clés, seule la notification dans l'application est créée (aucun faux "SMS envoyé"). */

export function smsConfigured(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_SMS_FROM || process.env.TWILIO_WHATSAPP_FROM));
}

export function toE164(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const raw = phone.replace(/[^\d+]/g, "");
  if (raw.startsWith("+")) return raw.length >= 11 ? raw : null;
  if (raw.startsWith("00")) return `+${raw.slice(2)}`;
  if (raw.startsWith("237") && raw.length === 12) return `+${raw}`;
  if (/^6\d{8}$/.test(raw)) return `+237${raw}`;
  return null;
}

async function twilioSend(to: string, from: string, body: string): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: body.slice(0, 600) }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function sendMessage(phone: string | null | undefined, body: string): Promise<{ sms: boolean; whatsapp: boolean }> {
  const result = { sms: false, whatsapp: false };
  const to = toE164(phone);
  if (!to || !smsConfigured()) return result;
  const smsFrom = process.env.TWILIO_SMS_FROM;
  const waFrom = process.env.TWILIO_WHATSAPP_FROM;
  if (waFrom) result.whatsapp = await twilioSend(`whatsapp:${to}`, waFrom.startsWith("whatsapp:") ? waFrom : `whatsapp:${waFrom}`, body);
  if (smsFrom && !result.whatsapp) result.sms = await twilioSend(to, smsFrom, body);
  return result;
}

/* Ne lève jamais d'erreur : une notification ratée ne doit pas bloquer une réservation. */
export async function notifyUser(input: { userId: number; title: string; body: string; kind: string; phone?: string | null }): Promise<void> {
  try {
    const pushed = await sendPush(input.userId, { title: input.title, body: input.body, url: input.kind === "message" ? "/messages" : "/notifications" }).catch(() => 0);
    const sent = await sendMessage(input.phone, `AfriVoyage — ${input.title}\n${input.body}`);
    await db.insert(notifications).values({
      userId: input.userId,
      title: input.title,
      body: input.body,
      kind: input.kind,
      channel: sent.whatsapp ? "WhatsApp + push" : sent.sms ? "SMS + push" : pushed ? "push (téléphone)" : "push",
    });
  } catch {
    /* ignoré volontairement */
  }
}
