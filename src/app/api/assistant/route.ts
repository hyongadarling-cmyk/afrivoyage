import { currentUser } from "@/lib/auth";
import { askAssistant } from "@/lib/assistant";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  const user = await currentUser();
  const body = (await request.json().catch(() => ({}))) as { message?: string };
  const message = (body.message ?? "").trim();
  if (!message) return Response.json({ error: "Message vide." }, { status: 400 });
  if (message.length > 600) return Response.json({ error: "Message trop long." }, { status: 400 });
  const reply = await askAssistant(message, user?.id ?? null);
  return Response.json(reply);
}
