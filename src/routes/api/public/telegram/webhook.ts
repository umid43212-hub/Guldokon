import { createFileRoute } from "@tanstack/react-router";
import { handleTelegramUpdate, isValidWebhookSecret, tg, type TgUpdate } from "@/lib/telegram.server";

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Telegram proves itself with the secret registered together with the webhook address.
        const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!isValidWebhookSecret(secret)) return new Response("Unauthorized", { status: 401 });

        const update = (await request.json()) as TgUpdate;
        if (typeof update.update_id !== "number") return Response.json({ ok: true, ignored: true });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Telegram repeats deliveries: each update is handled once.
        const { error: seen } = await supabaseAdmin.from("telegram_updates").insert({ update_id: update.update_id });
        if (seen) return Response.json({ ok: true, duplicate: true });

        try {
          await handleTelegramUpdate(supabaseAdmin, update);
        } catch (error) {
          console.error("telegram update failed", error);
          const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
          if (chatId != null) {
            await tg("sendMessage", { chat_id: chatId, text: "Xatolik yuz berdi. Qaytadan urinib ko'ring." }).catch(() => undefined);
          }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
