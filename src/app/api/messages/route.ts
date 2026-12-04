import { currentUser } from "@/lib/auth";
import { ChatError, readMessages, sendMessage, startConversation } from "@/lib/chat";

export const dynamic = "force-dynamic";

const fail = (error: unknown) =>
  error instanceof ChatError ? Response.json({ error: error.message }, { status: error.status }) : Response.json({ error: "Erreur inattendue." }, { status: 500 });

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const url = new URL(request.url);
  try {
    const rows = await readMessages(user.id, Number(url.searchParams.get("conversationId")), Number(url.searchParams.get("after") ?? 0));
    return Response.json({ messages: rows.map((m) => ({ id: m.id, mine: m.senderId === user.id, body: m.body, at: m.createdAt.toISOString() })) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour écrire." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (body.action === "start") {
      const kind = body.kind === "agency" ? "agency" : "partner";
      return Response.json({ ok: true, id: await startConversation(user.id, kind, String(body.ref ?? "")) });
    }
    const msg = await sendMessage(user.id, Number(body.conversationId), String(body.body ?? ""));
    return Response.json({ ok: true, message: { id: msg.id, mine: true, body: msg.body, at: msg.createdAt.toISOString() } });
  } catch (error) {
    return fail(error);
  }
}
