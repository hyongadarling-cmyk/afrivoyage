/* Paiement Mobile Money (MTN MoMo, Orange Money) et carte via CinetPay.
   Actif uniquement si CINETPAY_API_KEY et CINETPAY_SITE_ID existent : sinon l'application reste en démonstration. */

const BASE = "https://api-checkout.cinetpay.com/v2";

export function cinetpayEnabled(): boolean {
  return Boolean(process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID);
}

type Init = { transactionId: string; amount: number; description: string; name: string; email: string; phone: string; method: string; notifyUrl: string; returnUrl: string };

export async function initCinetpay(input: Init): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const [first, ...rest] = input.name.trim().split(/\s+/);
  try {
    const response = await fetch(`${BASE}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: input.transactionId,
        amount: Math.ceil(input.amount / 5) * 5, /* CinetPay exige un multiple de 5 en XAF */
        currency: "XAF",
        description: input.description.slice(0, 120),
        notify_url: input.notifyUrl,
        return_url: input.returnUrl,
        channels: input.method === "card" ? "CREDIT_CARD" : "MOBILE_MONEY",
        lang: "fr",
        customer_name: first || "Client",
        customer_surname: rest.join(" ") || "AfriVoyage",
        customer_email: input.email,
        customer_phone_number: input.phone,
        customer_address: "Cameroun",
        customer_city: "Douala",
        customer_country: "CM",
        customer_state: "CM",
        customer_zip_code: "00237",
      }),
    });
    const data = (await response.json()) as { code?: string; message?: string; data?: { payment_url?: string } };
    if (data.data?.payment_url) return { ok: true, url: data.data.payment_url };
    return { ok: false, error: data.message ?? "Le service de paiement n'a pas répondu." };
  } catch {
    return { ok: false, error: "Le service de paiement est injoignable. Réessayez." };
  }
}

/* Vérification serveur à serveur : on ne croit jamais le contenu du webhook. */
export async function checkCinetpay(transactionId: string): Promise<{ status: "ACCEPTED" | "REFUSED" | "PENDING" | "UNKNOWN"; amount: number }> {
  try {
    const response = await fetch(`${BASE}/payment/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ apikey: process.env.CINETPAY_API_KEY, site_id: process.env.CINETPAY_SITE_ID, transaction_id: transactionId }),
    });
    const data = (await response.json()) as { data?: { status?: string; amount?: string | number } };
    const status = data.data?.status;
    return { status: status === "ACCEPTED" ? "ACCEPTED" : status === "REFUSED" ? "REFUSED" : status === "WAITING_FOR_CUSTOMER" || status === "PENDING" ? "PENDING" : "UNKNOWN", amount: Number(data.data?.amount ?? 0) };
  } catch {
    return { status: "UNKNOWN", amount: 0 };
  }
}
