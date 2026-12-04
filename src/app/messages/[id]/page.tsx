import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChatThread } from "@/components/ChatThread";
import { currentUser } from "@/lib/auth";
import { ChatError, getConversationFor, readMessages } from "@/lib/chat";

export const dynamic = "force-dynamic";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const { id } = await params;
  if (!user) redirect(`/connexion?next=/messages/${encodeURIComponent(id)}`);
  try {
    const conversationId = Number(id);
    const { title } = await getConversationFor(user.id, conversationId);
    const rows = await readMessages(user.id, conversationId);
    return (
      <div className="mx-auto flex h-[calc(100svh-5rem)] max-w-2xl flex-col lg:h-[calc(100svh-6rem)]">
        <style>{"@media (max-width:1023px){header.sticky{display:none}}"}</style>
        <div className="flex items-center gap-3 border-b border-ink/10 bg-paper px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <Link href="/messages" aria-label="Retour" className="grid h-10 w-10 place-items-center rounded-full bg-sand text-ink">←</Link>
          <p className="truncate font-display text-lg font-extrabold text-ink">{title}</p>
        </div>
        <ChatThread conversationId={conversationId} initial={rows.map((m) => ({ id: m.id, mine: m.senderId === user.id, body: m.body, at: m.createdAt.toISOString() }))} />
      </div>
    );
  } catch (error) {
    if (error instanceof ChatError) notFound();
    throw error;
  }
}
