import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { corsJson, corsPreflight } from "@/lib/cors";
import { hashAdminKey } from "@/lib/telegram.server";

const body = z.object({ key: z.string().min(20).max(100) });

/**
 * Exchanges the key from the owner's Telegram button for a one-time sign-in ticket.
 * The key is only ever sent into a chat linked as the shop owner's, and stops working
 * when it expires or the chat is unlinked.
 */
export const Route = createFileRoute("/api/public/telegram/admin-session")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => {
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return corsJson({ ok: false }, 400);
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");

        const { data: session } = await db
          .from("telegram_admin_sessions")
          .select("chat_id, expires_at")
          .eq("token_hash", hashAdminKey(parsed.data.key))
          .maybeSingle();
        if (!session || new Date(session.expires_at).getTime() < Date.now()) return corsJson({ ok: false }, 401);
        const { data: linked } = await db.from("telegram_admins").select("chat_id, user_id").eq("chat_id", session.chat_id).maybeSingle();
        if (!linked) return corsJson({ ok: false }, 401);

        // The owner's chat gets its own panel account, created the first time the panel is opened.
        const email = `tg${session.chat_id}@telegram.guldokon.app`;
        let link = await db.auth.admin.generateLink({ type: "magiclink", email });
        if (link.error || !link.data.user) {
          const created = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { telegram_chat_id: session.chat_id } });
          if (created.error) console.error("panel account failed", created.error.message);
          link = await db.auth.admin.generateLink({ type: "magiclink", email });
        }
        const user = link.data.user;
        const tokenHash = link.data.properties?.hashed_token;
        if (link.error || !user || !tokenHash) {
          console.error("panel ticket failed", link.error?.message);
          return corsJson({ ok: false }, 500);
        }

        const { error: roleError } = await db.from("user_roles").upsert({ user_id: user.id, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
        if (roleError) {
          console.error("panel role failed", roleError.message);
          return corsJson({ ok: false }, 500);
        }
        if (linked.user_id !== user.id) await db.from("telegram_admins").update({ user_id: user.id }).eq("chat_id", session.chat_id);
        return corsJson({ ok: true, tokenHash });
      },
    },
  },
});
