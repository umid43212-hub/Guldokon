import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { tg } from "./telegram.server";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type BotLinkCode = { ok: true; code: string; botUsername: string } | { ok: false; error: string };

/** Admin only: a one-time code that links the admin's Telegram chat to the bot (valid 15 minutes). */
export const createBotLinkCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BotLinkCode> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin !== true) return { ok: false, error: "Bu amal faqat admin uchun." };

    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const code = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
    await context.supabase.from("telegram_link_codes").delete().eq("user_id", context.userId);
    const { error } = await context.supabase.from("telegram_link_codes").insert({
      code,
      user_id: context.userId,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    });
    if (error) {
      console.error("link code failed", error);
      return { ok: false, error: "Kod yaratib bo'lmadi. Qaytadan urinib ko'ring." };
    }
    try {
      const me = await tg<{ username?: string }>("getMe", {});
      return { ok: true, code, botUsername: me.username ?? "" };
    } catch {
      return { ok: false, error: "Bot bilan aloqa yo'q. Birozdan keyin urinib ko'ring." };
    }
  });
